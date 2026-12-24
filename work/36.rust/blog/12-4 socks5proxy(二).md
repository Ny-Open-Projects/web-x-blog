# 12-4 socks5proxy(二)

接下来我们去处理一下 SOCKS5 的协议，处理过程就写在这个 handle 函数里面。到目前为止，整个代理的骨架代码是这样的：

```rust
use std::net::TcpListener;
use std::net::TcpStream;
use std::io::{self, Read, Write};

fn main() {
    let listener = TcpListener::bind("127.0.0.1:1080").unwrap();
    println!("Listen and server on {}", listener.local_addr().unwrap());
    for stream in listener.incoming() {
        match stream {
            Ok(stream) => {
                let mut thread = thread::spawn(move || {
                    // 处理客户端连接的逻辑
                    // 例如：读取客户端请求，解析SOCKS5协议，转发到目标服务器
                });
                // 等待线程完成
                thread.join().unwrap();
            }
            Err(e) => {
                println!("error: {:?}", e);
            }
        }
    }
}
```

先来看一下 SOCKS5 协议的说明，我们去维基百科里面找到 SOCKS 的词条。SOCKS5 上面还有一个版本叫 SOCKS4，这两个版本最大的区别就是 SOCKS5 支持 UDP，而 SOCKS4 不支持 UDP。但是我们目前写的这个代理不会去处理 UDP，所以说这个新的特性可能感受不到。

SOCKS5 这个协议定义在 RFC 1928 里面，感兴趣的话可以去看一下这个 RFC，协议的定义比较详细，其实也不长。我们主要看一下 SOCKS5 的协议内容，首先看它的一些步骤。

## SOCKS5 协议的五个步骤

第一步，当客户端连接到代理的时候，客户端会发送一个 Greeting（问候），这个 Greeting 里面会包含一些支持的身份验证方法列表。第二步，服务端从它发送的身份验证列表里面选择其中一种方法，然后响应给客户端。第三步，根据服务端选择的方法，客户端和服务端之间可能会传递多少消息，但是也可能一条消息都不会传，这取决于服务端所选择的方法。像我们这个例子里面，服务端会使用不需要身份验证的方式，就是你不需要任何信息就能连到我的机器上，所以第三步其实是空的，不需要传任何数据。第四步，客户端发送一个类似 SOCKS4 的连接请求，它的作用就是把一个地址加上它的端口发送给服务端，告诉服务端我要连到这个地址上。第五步，服务端响应这个请求，它会告诉客户端：你要的那个地址，我是连上了呢，还是没有连上。

```mermaid
sequenceDiagram
    participant C as 客户端
    participant S as 服务端
    C->>S: "发送 Greeting 含验证方法列表"
    S-->>C: "选择一种验证方法并响应"
    Note over C,S: 不需要身份验证时 第三步不传递消息
    C->>S: "发送 Connection Request 含地址与端口"
    S-->>C: "响应地址是否连上"
```

## 解析 Client Greeting

首先来看第一步，也就是客户端发送 Greeting 消息的数据格式，以及代码里面需要怎么去做处理。

Client Greeting 的第一个字段是 VER，byte 大小是 1，只有一个 byte；第二个是 NMETHODS，byte 大小也是 1；第三个是 METHODS，是 variable。一个个字段来看：VER 是 SOCKS version，后面括号里是 0x05，表示必须是 0x05，不能是其他的 byte。NMETHODS 是 Number of authentication methods supported，有一个含义：我支持的验证方式有几种。如果是 3，就表示我支持三种验证方式；如果是 1，就表示我支持一种验证方式。METHODS 就是具体的验证方式的列表，每一种验证方式的大小都是一个 byte：0x00 表示不需要验证，0x01 是 GSSAPI，0x02 是使用用户名和密码来进行验证。后面还有一些其他的验证方式，比较小众，可以略过去。

这里提个问题：如果说现在客户端发了一个这样的消息过来，`0x05 0x02 0x00 0x02`，这是什么意思？首先看第一个 byte 0x05，很明显就是 version 0x05；然后 0x02 表示 NMETHODS 是 0x02，表示我支持两种验证方式；因为每一种验证方式它的大小是一个 byte，因此后面还有两个 byte，一个是 0x00，一个是 0x02，0x00 表示不需要验证，0x02 是用户名和密码。

然后服务端会返回一个响应：第一个字段是 VER，必须是 0x05；第二个是 CA，表示我从你的列表里面选择了一种验证方式，然后我把这种验证方式返回给你。这就是服务端的返回。

接下去我们把 Greeting 的客户端和服务端的代码写一下。首先要解析 Client 的 Greeting，也就是要从这个 stream 里面去读数据。你可能会发现一个问题：这是我们的 src stream，它是一个不可变的 TCP Stream 引用，但是我们要去读数据或者写数据，一定是需要它是可变的。这里涉及 Rust 里面做 TCP 编程的一个小技巧：通常来讲我们传这个 TCP Stream，一般会传一个不可变引用，但事实上你可以把这个不可变引用变成一个可变引用。怎么变呢？我们创建两个新的变量，一个叫做 src_reader，一个叫做 src_writer，它们也很简单，就是把 src stream try_clone 一下：

```rust
let mut src_reader = src.try_clone().unwrap();
let mut src_writer = src.try_clone().unwrap();
```

你可能会奇怪，src_reader 和 src_writer 不是一样的东西吗？都是把 src stream try_clone 了一下，只是给它起了两个名字，一个叫 reader，一个叫 writer。这主要是为了方便开发者记忆，方便阅读代码的人看，这也是 Rust 里面做 TCP 编程的一个小技巧。别忘了在它前面加上 `mut`，表示它们是可变的。

然后创建一个 buff，类型是 `[u8]`，初始化为 0，长度是 256：

```rust
let mut buff = [0u8; 256];
```

之后我们就可以把数据写到 buff 里面。从 src_reader 里面调用 `read_exact`，读一个 byte，放到 buff 的 index 等于 0 这个位置。因为 VER 必须是 0x05，如果 buff[0] 不等于 0x05，就表示我的数据有问题，这个时候简单一点，直接给它 panic 掉。然后我们再去取 NMETHODS，它也是一个 byte，也就再去读一个 byte，NMETHODS 就等于 buff[0] as usize，那么它就表示后面还有几个 byte 要去读，那么我们再去从 src_reader 里面读 NMETHODS 这么多 byte：

```rust
src_reader.read_exact(&mut buff[0..1]).unwrap();
if buff[0] != 0x05 {
    panic!("invalid version");
}

src_reader.read_exact(&mut buff[0..1]).unwrap();
let nmethods = buff[0] as usize;
src_reader.read_exact(&mut buff[0..nmethods]).unwrap();
```

直接 panic 掉这种方式也是开发的时候比较经常使用的：当你要去写一个 demo 的时候，你希望把自己所有的注意力都放到让这个 demo 的主流程跑通上面，目前不太想去过于关注比如像错误处理这种偏工程化的东西，现在只想让流程跑通。因此如果流程走到了一个不是主流程的地方，那就直接把它 panic 掉。写 demo 代码的时候，这是一个非常有用的技巧。

那你现在知道为什么这个 buff 的长度要是 256 了吗？因为 NMETHODS 是一个 byte，一个 byte 最多大小是 256，因此可以保证这里面的所有数据一定能全部读到这个 buff 里面，这就是 buff 的长度是 256 的原因。

这里面可能需要注意一下：因为我们现在只打算去实现不需要身份验证的这种方式，因此你必须要去保证，读出来的这么多数据当中必须要包含 0x00 这个 byte，这是一定要保证的。这里直接写个注释就好了，不自己去判断了。这就是前面所说的：你想让主流程跑通，就把所有的注意力放到主流程上面，不是主流程的东西就先暂时放一放。

然后 buff 开始返回。首先 VER 很简单，0x05；然后第二个 CA，因为我们准备支持没有身份验证这种方式，因此就给它写个 0 进去就好了。做完这一步之后打一个日志，叫 greeting done，这样就表示这一步已经做完了：

```rust
src_writer.write(&[0x05, 0x00]).unwrap();
println!("greeting done");
```

我们运行了代码，然后在这里面用 curl 去发一个请求过来。那他现在一定是失败的，因为我们还没有真的去处理。看一下我们的日志：现在程序打印出了 greeting done，那就表示前面代码没有问题了，可以继续去写下面一部分代码。

下面这一部分是当 authentication 是 0x02 的时候，也就是你用用户名和密码的时候，你需要去传的数据结构。因为我们现在传的是 0x00，不需要身份验证，所以这一部分是不需要的，我们直接跳过。

## 解析 Client Connection Request

接下来看 Client Connection Request，也就是上面所说的第五步，客户端发送一个 Connection Request。首先还是一个 VER，一个 byte，这个也好理解，我们就把上面代码复制一下，它必须要是 0x05。然后看第二个，它是 CMD，大小也是 1，我们先把它取出来。CMD 表示 command code，它有三种可能值：0x01、0x02、0x03。我们目前主要会去实现这个 0x01；0x03 是 UDP，我们目前不会实现；0x02 叫做 port binding，意思是当我收到这个请求之后，服务端会在本地去监听一个端口，然后等待别人连这个端口，再在这个数据里面去传输消息。像这种方式其实是一个被动的数据接收方式：我开端口，然后被动地等别人接入到我上面。这种方式在早期的互联网，可能 30 年前，其实好多的网络协议都会有这种设计，但是目前几乎不会用这种方式了，因为服务端自己在机器上面开端口，很容易出问题，不单单是安全问题，还有像性能问题，或者防火墙的问题。我们知道现在好多服务器是被防火墙保护的，它只有其中几个端口是允许外面连的，比如 80 或 443；你在服务端自己机器上开其他端口，其实过不了防火墙；如果你要放开防火墙的话，那防火墙存在的意义好像也没什么用了。所以目前一般就是用这种 0x01，主动连接的方式。

这个时候我们再做一些比较激进的事情：判断一下这个 CMD 是不是 0x01，如果不是的话直接 panic 掉，其他不支持。再看 RSV，它是 reserved，必须是 0x00。这个也简单，我们再去代码里面读一个 byte，如果它不是 0x00，就给它 panic 掉：

```rust
src_reader.read_exact(&mut buff[0..1]).unwrap();
if buff[0] != 0x05 {
    panic!("invalid version");
}

src_reader.read_exact(&mut buff[0..1]).unwrap();
let cmd = buff[0];
if cmd != 0x01 {
    panic!("unsupported command");
}

src_reader.read_exact(&mut buff[0..1]).unwrap();
if buff[0] != 0x00 {
    panic!("invalid reserved");
}
```

然后看后面 DST.ADDR，它是个 variable。这个数据结构比较复杂：DST.ADDR 头首先有个 type，type 可以是 1、3、4，1 的话是 IPv4 地址，3 的话是域名，4 的话是 IPv6 地址；然后后面是 addr，它也是个可变的。如果 type 是 1，那么 addr 长度就是 4，代表 IPv4 地址；如果 type 是 3，那么 addr 就代表一个字符串，首先它前面一个 byte 表示的是字符串的长度，然后后面 1 到 255 个 byte 就表示字符串的真实数据，这个字符串代表域名；如果 type 是 4 的话，就是 IPv6 地址。

我们再去读一个 byte，读出来是 type，给它做一下 match：如果是 0x01，它是 IPv4；如果是 0x03，它是域名；如果是 0x04，它是 IPv6；如果是其他的数据呢，老办法 panic 掉：

```rust
src_reader.read_exact(&mut buff[0..1]).unwrap();
let host = match buff[0] {
    0x01 => {
        // IPv4
        src_reader.read_exact(&mut buff[0..4]).unwrap();
        std::net::Ipv4Addr::new(buff[0], buff[1], buff[2], buff[3]).to_string()
    }
    0x03 => {
        // 域名
        src_reader.read_exact(&mut buff[0..1]).unwrap();
        let len = buff[0] as usize;
        src_reader.read_exact(&mut buff[0..len]).unwrap();
        String::from_utf8(buff[0..len].to_vec()).unwrap()
    }
    0x04 => {
        // IPv6
        src_reader.read_exact(&mut buff[0..16]).unwrap();
        std::net::Ipv6Addr::new(
            buff[0] as u16 << 8 | buff[1] as u16,
            buff[2] as u16 << 8 | buff[3] as u16,
            buff[4] as u16 << 8 | buff[5] as u16,
            buff[6] as u16 << 8 | buff[7] as u16,
            buff[8] as u16 << 8 | buff[9] as u16,
            buff[10] as u16 << 8 | buff[11] as u16,
            buff[12] as u16 << 8 | buff[13] as u16,
            buff[14] as u16 << 8 | buff[15] as u16,
        )
        .to_string()
    }
    _ => panic!("unsupported address type"),
};
```

IPv4 的 addr 长 4，我们读 4 个 byte，然后把这 4 个 byte 组合成 IPv4 地址。在 Rust 里面，`std::net::Ipv4Addr` 后面有个 `new` 方法，它接收 4 个参数，分别是 a、b、c、d，就表示 4 个 byte，很简单，就是 buff[0]、buff[1]、buff[2]、buff[3]，然后调用它的 `to_string` 把它转换成 String。为什么要转换成 String？是为了后面操作方便。

域名的话，首先有一个 byte 表示长度，然后我们就已经把这个域名后面的那一串 bytes 给拿到了。我们要做一个转换，把这些 bytes 转换成 String。在 Rust 里面，把 bytes 转换成 String 用 `String::from_utf8` 这个方法。比如转换出来可能就是 baidu.com 这么一个域名。

IPv6 的话，它的长度是 16 个 byte，这个 IPv6 和 IPv4 的长度应该算是一些网络基础知识，现实生活中应该用得也挺多的，现在像国家、包括像一些网站，都有从 IPv4 转 IPv6 的趋势。IPv6 这里比较复杂，我们看下 Ipv6Addr 的 new，它参数很多，从 a 到 h 总共 8 个参数，并且是 u16 的。但是我们现在拿到的是 16 个 u8，我们要把 16 个 u8 转换成 8 个 u16，可以这么做：`buff[0] as u16` 然后往左边移 8 位，再给它做一下或，就是 `buff[1] as u16`，这就是一组，然后 2、3、4、5、6、7、8，我们给它复制 8 遍，这里面各个索引要记得改一下。

在拿到 host 之后，我们要把 port 拿到。端口的大小是两个 byte，我们从 reader 里面拿两个 byte，然后 host 和 port 都有了，我们就可以拿到目的地址了，用一个字符串来表示，然后再打印一条 log：

```rust
src_reader.read_exact(&mut buff[0..2]).unwrap();
let port = buff[0] as u16 << 8 | buff[1] as u16;

let addr = format!("{}:{}", host, port);
println!("connect to {}", addr);
```

现在再来跑一下 `cargo run`，然后再用 curl 来测试一下，看它的数据：现在是 baidu.com 80。如果我现在改成 https，再来看一下，现在就是 443 了。我们是不是已经拿到它的地址了？

## 连接目的地址并转发数据

在拿到地址之后，做一件事情：对这个地址创建一个连接，我们创建了一个 dst_stream。那同样的，我们把这个 dst_stream 也给它分成两部分，一部分叫做 reader，一部分叫做 writer：

```rust
let dst_stream = std::net::TcpStream::connect(&addr).unwrap();
let mut dst_reader = dst_stream.try_clone().unwrap();
let mut dst_writer = dst_stream;
```

现在我们已经连上目的地址了。在连上目的地址之后，我们需要返回客户端一些消息，就表示说我已经连上了。第一个是 VER，这个没问题；第二个是 REP，主要关注第一个值，0x00 表示请求已经接受，然后后面的话是一些错误，比如说 0x01 是一般错误，比如你现在传入的这个地址不对，那你就可以去用后面那些状态码。我们现在只处理最简单的情况，就是连接已经建立。RSV 保留必须是 0x00，然后是 BND.ADDR 和 BND.PORT，它主要是针对：如果你客户端的 connection request 它的 cmd 是 0x02 的话，那么你需要去填这个 BND.ADDR 和 BND.PORT，如果不是的话你不需要填。因为我们前面已经做过了，只处理 0x01 的 cmd，因此这些地方你可以给它留空。

那么 src_writer 就写一下我们应该去传什么数据：首先 0x05 没问题，因为我们现在连接已经建立了；REP 选 0 也没问题；RSV 选 0；然后 BND.ADDR 你是要按照上面这个格式写的，有个 type 还有个 addr，我们选这个 IPv4，那么 type 是 1，我们写 0x01；然后 IPv4 它要写 4 个 byte，1、2、3、4，我们给它忽略掉，因为客户端它其实不会去处理这个方面的消息的，我们直接让它写 0 就好了；然后还有个 BND.PORT，同样的因为我们用的不是 BIND 这个 cmd，所以我们就直接给它写两个 0 就好了：

```rust
src_writer
    .write(&[0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
    .unwrap();
```

这样子到服务端就把它那个连接建立之后的 response 给它发出去了。

最后最后一步，我们要做一件事情：我们目前有一个 src 的 reader 和 writer，还有一个 dst 的 reader 和 writer，我们要把它们的 reader 和 writer 互相给连接起来，你一个地方 read 到一个 byte，那么一定把这个 byte 写到另外一个地方的 writer 里面。那可以怎么写呢？我们让 `std::io::copy`，copy 就是拷贝数据，从 src 的 reader 里面把它的数据全部拷贝到 dst 的 writer 里面。我们这后面直接再点一下 `.ok()`，这个 ok 什么意思？就是因为这个 copy 它后面返回的是一个 Result，我们关心它是否有错误，那么这个时候你就可以直接使用点 ok，然后吞掉了，当然你也可以去处理一下它的错误。不过啊，就是我们现在在写 demo，怎么快怎么来，就不要去太多的去考虑错误处理这方面问题。然后同样的，我们再把 dst 里面的数据拷贝到 src 的 writer 里面：

```rust
std::io::copy(&mut src_reader, &mut dst_writer).ok();
std::io::copy(&mut dst_reader, &mut src_writer).ok();
```

那这样子我们的代理就写好了。我们来运行一下，有个错误：我们这里少了一个问号，因为它返回的是一个 Result。给它后面加上问号之后，你发现没有，现在已经返回数据了，baidu.com 已经返回数据了。如果是 google.com 呢，你发现现在也能返回数据。我们的 socks5 这么一个网络代理就已经写完了。

## 小结

通过这一节课的内容，主要是两方面知识：一方面就是网络在 Rust 里面你怎么去写网络相关的代码；一方面就是多线程，多线程的话主要就考虑一下它的一种写法：`move` 然后两个竖线，后面加一个大括号，你去创建一个新的线程，一个最基础的写法就这么写。感兴趣的话，线程方面的知识可以继续往下看。

其实像 Rust，它目前去做一些基础网络开发还是有的。就是说虽然说你拿 Rust 去写网络方面的应用层开发可能不太多，比如说写什么 web 后端可能不太多，但是像一些网络的中间件还是有的，就这方面的知识，Rust 在这方面的应用场景还是有一些的。就比如说像我们这节课讲的这个网络中间的代理，你其实也可以拿 Rust 去写一些像堡垒机啊，或者是像这样的一些应用工具。
