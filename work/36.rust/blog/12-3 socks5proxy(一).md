# 12-3 socks5proxy(一)

接下来正式来写之前演示过的代理工具。因为要写一个命令行工具，所以先用 `cargo new --bin` 创建一个新项目，项目名直接叫 socks5-proxy，因为我们主要是实现一个 SOCKS5 协议的代理。项目创建好之后，导入 VS Code，打开 main.rs。

## 解析命令行参数

首先要做的事情是解析命令行参数。我们要实现的这个命令行工具名叫 socks5-proxy，它接收一个 `-l` 参数，`-l` 后面可以跟上一个地址，也就是本地要监听的地址。比如写成 `-l 127.0.0.1:1080`，就是要监听本地的 127.0.0.1:1080；如果写成 `-l 8080`，那么就是要监听本地的 8080 端口。

要解析命令行参数，需要使用一个工具。这里使用 Rust 的第三方库 argparse，它是 crates.io 上的一个命令行解析工具。它的用法很直接，首页给出的 dependencies 可以直接复制到 Cargo.toml 里：

```toml
[dependencies]
argparse = "0.2"
```

先来看它的 example。前面是导入这个库的一些数据结构，主要看 main 里面：首先定义了一个 mutable 的 verbose 变量，目前等于 false；然后又定义了一个 mutable 的 name 变量，等于 "word"。这里要注意，它创建了一个新的代码块，这是为了限制它的作用域，也就是限制 `ap.refer` 的作用范围。在代码块里面做的事情是：`let mut ap = ArgumentParser::new()`，然后 `ap.set_description(...)`，description 就是当你敲入 `--help` 的时候，它会把这个 description 显示出来。然后是 `ap.refer(...)`，它把 verbose 这个变量的 mutable 引用传了进去；`add_option` 的 `-v` 就是它的一个缩写，你可以直接在命令行里敲入 `-v` 或者 `--verbose`；它的动作是 `StoreTrue`，就是你敲入这些命令的时候，把这个 verbose 置为 true。下面的 name 也是类似的，只不过 name 没有简写，你不能用 `-n`，只能写它的 long name，也就是 `--name`；它的动作是 `Store`，就是你传入什么，它就 set 什么。定义完之后，再用 `ap.parse_args_or_exit()`，然后就可以直接用下面定义的变量了，比如 `if verbose { ... }`。

我们的代码里也这样写。首先把 argparse 放到 Cargo.toml 里，然后定义需要通过命令行传入的变量。现在想接受一个 listen 的地址，那么就定义一个 `listen` 的 String 变量，给它一个默认值：当你没有传入的时候，默认值就是 127.0.0.1:1080。之后按照 argparse 主页上的例子，创建一个新的代码块，在这个代码块里面创建一个 `ap`：

```rust
let mut listen = "127.0.0.1:1080".to_string();
{
    let mut ap = ArgumentParser::new();
    ap.set_description("socks proxy");
    ap.refer(&mut listen)
        .add_option(&["-l", "--listen"], Store, "listen address");
    ap.parse_args_or_exit();
}
println!("listen and serve on {}", listen);
```

其中 `ap.set_description` 里面传入一个字符串的引用，直接写上 "socks proxy"；然后使用 `ap.refer` 的 `add_option`，option 的 name 希望它有一个短命名叫做 `-l`，当然也可以有一个长命名叫做 `--listen`；action 的动作是 `Store`；还有它的一个 help，写上 "listen address"。在定义完参数之后，做一件事情：`ap.parse_args_or_exit()`，也就是解析或者退出。最后打印一下，看一下是不是能正常取到命令行的这个参数。

现在命令行参数的解析代码写完了，可以测试一下。`cargo build` 之后，如果直接什么都不传入参数，它就会直接打印出 "listen and serve on 127.0.0.1 1080"；如果敲入 `--help`，你会发现它打印出了一些 help 的信息，下面的 option arguments 能展示出来，我们现在有 `-l, --listen`；如果现在用 `-l` 让它监听 8080 端口，你会发现它现在打印出来的数据变成了 "listen and serve on 127.0.0.1 8080"。到目前为止，我们就可以拿到命令行里面的参数了。

## 创建 TCP 监听

在这之后，虽然说打印出了要绑定到本地的 listen 地址，但实际上还没有真的去绑定。接下来要做的事情是创建一个本地的监听端口，然后去监听 TCP 协议。

在 Rust 里面创建 TCP 的 listener：标准库 std 下面有一个叫做 net 的模块，net 模块下面有一个叫 `TcpListener` 的数据结构，然后它后面有一个叫做 `bind` 的函数。`bind` 要求接收一个 `&str`，因为我们的 listen 是 String，但是 `bind` 要求的是一个地址，你可以直接传一个 `&str` 的引用进去，那么我们就 `listen.as_str()`，这时候直接 `unwrap` 就好了。为什么可以放心大胆地用 `unwrap`？因为如果 unwrap 失败，就是说你这个端口被占用了；如果你的端口被占用的话，程序继续运行其实没什么用，所以说如果端口被占用的话，就直接打个错误然后中止程序就好了：

```rust
let listener = TcpListener::bind(listen.as_str()).unwrap();
```

创建好 listener 之后，到时候会有不少的 TCP 连接进来，那我们要去处理连接。在 Rust 里面要这么处理：

```rust
for stream in listener.incoming() {
    match stream {
        Ok(stream) => {
            std::thread::spawn(move || {
                if let Err(e) = handle(stream) {
                    println!("error: {:?}", e);
                }
            });
        }
        Err(e) => {
            println!("error: {:?}", e);
        }
    }
}
```

一定要注意在 for 循环里面去处理。它的 stream 是一个 Result 结构，就是你的连接有可能创建成功，也有可能创建不成功。不要觉得都 incoming 了，为什么会创建不成功，其实在 Linux 里面有很多方式可以让你创建连接失败，比如说你本地的文件描述符已经超过最大值了。Linux 里面本地文件描述符默认值是 1024，一个 TCP 连接会占两个文件描述符，如果你已经有了 512 个连接，那么再去创建新的文件描述符就是没办法创建的。所以 match stream：如果是 Ok，就是连接创建成功了；如果是 Err，就给它打一个错误信息就好了。

如果连接创建成功，data 这个东西叫做 TcpStream。如果创建成功，就像我们在其他语言里面写的一样，非常类似，我们去创建一个处理函数，就叫 handle 吧。handle 接受一个 src 的 stream，也就是一个来源的流，它的数据类型是 `std::net::TcpStream`，然后它会去返回一个 Result。正常来讲它不会有任何返回值，它就是一个空的返回值，但是它可能会返回一些错误，错误的话我们就统一了，直接用 `Box` 然后把它的类型给抹掉：

```rust
fn handle(src: std::net::TcpStream) -> Result<(), Box<dyn std::error::Error>> {
    println!("new connection from {}", src.peer_addr().unwrap());
    Ok(())
}
```

现在就可以直接把 data 传到这个 handle 里面。但是这里要注意一个问题：handle 是一个阻塞的函数，然后你这里是在一个 for 循环里面，那么同一时间只能处理一个 TCP 的连接，这肯定是错的。因此我们要做一件事情：把这一行代码用一个新的线程来处理，创建一个新的线程，然后在这个新的线程里面去 handle 这个 TCP 的连接。

在 Rust 里面创建新的线程是这么写的：

```rust
std::thread::spawn(move || {
    if let Err(e) = handle(stream) {
        println!("error: {:?}", e);
    }
});
```

一开始可能会有点不习惯：`move` 然后两个竖线，然后一对大括号。这个东西其实是一个闭包，目前只要先知道：创建线程的话，一个通用的写法就是这么写，先了解到这一点其实已经足够了。后面更详细的，比如为什么要这么写，可以自己去研究。

然后我们就可以把 handle 这种代码给它塞进去。但是我们知道这个 handle 它其实后面可能会返回 Err，那我希望如果这个处理函数返回了 Err，还是希望把这个 Err 给它打印一下，不然的话错误就被吃掉了，被吃掉的话上去 debug 就会比较困难，我们还是给它处理一下。

再回过来完善一下 handle 这个函数。handle 里面现在什么都没做，我们在里面去打印一条消息，打印一下这个网络连接是从哪里来的。TcpStream 这个结构体里面有一个叫做 `peer_addr` 的东西，它就表示你这个连接是从哪里来的，我们把它给打印一下。

## 运行测试

现在来运行一下项目。你可以看到，我们已经打印到 1080 端口上了，然后这个项目目前是一个被卡住的状态，因为它正在去跑这一段代码，它正在不停地用 for 循环尝试从 listener 里面去拿到 TCP 连接。

用 curl 来测试：

```
curl --socks5-hostname 127.0.0.1:1080 http://baidu.com
```

curl 报了个错："unable to save initial socks5 response"，表示我没有收到 socks5 的一个响应信息。这很正常，因为我们的 handle 函数里面什么都没写。但是现在它打印出了一条消息：127.0.0.1:39652，这表明我接收到了来自 127.0.0.1:39652 这个端口的新的 TCP 连接。

```mermaid
flowchart TD
    A["解析命令行参数"] --> B["TcpListener::bind 监听地址"]
    B --> C["listener.incoming 循环"]
    C --> D{"连接创建成功吗"}
    D -->|"Ok"| E["std::thread::spawn 新线程"]
    D -->|"Err"| F["打印错误信息"]
    E --> G["handle 处理连接"]
```

到此为止，我们的大框架其实已经写好了。
