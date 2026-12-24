# 9-7 Rust中的系统时间SystemTime

接下来学习一下 Rust 里面对于时间的一些处理。其实 Rust 标准库里面的时间处理，只提供了一些非常底层的方法。如果说你需要去使用一些高级方法，比如说像日期的处理之类，或者是说像星期几这种处理之类的话，那 Rust 标准库里面其实是没有给你提供的，你可能会需要去使用一些第三方库。这里主要先来看一下 Rust 标准库里面提供的这些非常底层的 API 怎么去使用。

Rust 里面用于处理时间的 crate 在 std::time 下面，然后这个 crate 下面有一个比较重要的数据结构，叫做 SystemTime。你看它的名字就知道，它其实是一个系统时间。

## 获取系统时间

我们可以使用 SystemTime::now 来获得系统时间。但是这里必须要提一句，这个 SystemTime 是系统时间，这个系统时间不是我们真实世界的时间，这点一定要注意。它是你这个计算机里面你的 Rust 程序通过系统调用，然后操作系统给这个 Rust 的程序返回的一个系统时间。

我们可以来打印一下这个 now 里面它有什么东西。运行一下，你可以看到这个 now，println! 打印出了一个 SystemTime，然后它里面有两个成员，一个叫 tv_sec，一个叫 tv_nsec。这两个成员说实话不重要，就是说因为你没有办法去直接使用它们，为什么？因为它不是一个 public，它是一个私有的成员。比如说现在想去使用 now.tv_sec，你会发现它没有，为什么？因为这两个成员它不是 public 的，它是一个私有的，你不应该去直接去使用它们。

那事实上你这个 SystemTime，我们说过它是一个系统时间。你现在装了一个 Windows，然后另外一个人，他装了一个 Linux，你们在相对比较同时的时候，都去调用这个 SystemTime::now，然后你返回出来的结果，可能两个系统是有不一样的，这个是可能的。比如说你像苹果，或者是说像是 Darwin，或者是 Unix、Linux，你不同的操作系统，你访问的东西有可能是不一样的，这只是一个可能性。

## 时间戳

如果说我们想去使用这么一个时间的话，通常来讲的话，我们需要把它转换成 timestamp。我们需要使用 SystemTime 里面的一个方法，叫做 duration_since，它的意思就是说，我自从过去的某个时刻开始，我到现在它经过了多少时间，它是一个 Duration。

然后我们要拿到的是 timestamp，timestamp 它的起始时间是 SystemTime::UNIX_EPOCH，它的起始时间是这个 SystemTime::UNIX_EPOCH。这样的话，我们就拿到了 timestamp。timestamp 是从 1970 年 1 月 1 日到现在的秒数。SystemTime 你不同的操作系统，你可能返回不一样的数据，但是这个 timestamp 它永远都是固定的，它就是自从 1970 年 1 月 1 日到现在的秒数。

我们可以来打印一下。重新来运行一下，你发现它现在的 timestamp 是一个 Ok 类型，直接后面给它加一个 unwrap，这样子的 timestamp 就是一个秒数，它总共有这么多秒，后面是这个秒的一些小数点。

那你会发现这个 duration_since，就是它可能会返回 Err。什么情况下它会返回 Err？就是你前面的这个时间比后面的这个时间还有迟的时候，它会返回 Err。

```mermaid
flowchart TD
    A["SystemTime::now 获得系统时间"] --> B["duration_since"]
    C["SystemTime::UNIX_EPOCH 起始时间"] --> B
    B --> D["Duration 一段时间"]
    D --> E["timestamp 从 1970 年 1 月 1 日到现在的秒数"]
```

## Duration 与 sleep

然后我们在程序里面还有一个功能，可能是会比较常用的，就是 sleep，就是我想让我的程序去休眠一下，休眠一段时间。那在 Rust 里面的话，你想去使用 sleep 这个方法，你需要去引入 std::thread，就是线程，它里面有个叫 sleep。它的意思就是说，我调用这个 sleep 方法，我可以把自己这个线程给它挂起来一段时间。

你会发现这个 sleep，它接收的参数类型是 Duration。然后这个 timestamp，你会发现它的类型也是 Duration。但是 Duration 它也在 std::time 这个 crate 的下面，它有一个叫做 Duration 的这个结构。Duration 它就是两个时刻之间的一段时间。我们去使用 Duration 的话，可以去用它的一些构造方法，比如说像 Duration::from_secs。这样子的话就是说，如果现在填入了 4.2，那么这个 Duration 它就是 4.2 秒。然后我们现在用 sleep 把这个 Duration 传到这个 sleep 里面，也就是说我现在的进程它会去暂停 4.2 秒。

```rust
use std::thread::sleep;
use std::time::{Duration, SystemTime};

fn main() {
    let now = SystemTime::now();
    sleep(Duration::from_secs(4));
    println!("{:?}", now.elapsed());
}
```

不过这里要注意，我们不能去填浮点数，因为它这个 from_secs 它只能是一个 u64，那么我们就直接填 4 就好了，这样的话就是 4 秒。它在运行程序的时候现在卡住了，然后暂停了 4 秒之后，它现在打印出了这个 println 里面的数据，elapsed 等于 4.000501173 秒。

这个 elapsed 这个东西，它其实是一个航运里面的常见缩写。ela 的话，就是说你一艘船从一个港口出发，到另外一个港口上岸为止，你中间所经历的这段时间在航运里面就是用 ela 来表示。然后我们现在程序里面的话，就是也会经常地去使用 elapsed 这个单词来表示你程序执行的一段时间或者说休眠的一段时间，反正就是说中间的这么一段时间会比较经常地去用 elapsed 这个东西来表示。

## 时间的加减

然后 SystemTime 里面它还有一些方法。比如说现在拿到了这个 now，我当前的系统时间，如果如果说我想去取得一分钟之后的时间或者一个小时之后的时间，我可以怎么做呢？SystemTime 里面它后面有一些方法，比如说叫 checked_add。checked_add 就是说我加上一段时间。比如说我们要加上 60 秒，那么就是 Duration::from_secs(60)，我们就得到了 future，未来就是一分钟之后的未来。我们可以来打印一下，你可以看到现在 now 是多少，叫 1629004027，然后 future 是 1629004087，中间正好是相差 60 秒。

下面是一个综合示例：

```rust
use std::thread::sleep;
use std::time::{Duration, SystemTime};

fn main() {
    // 获取当前时间
    let mut now = SystemTime::now();
    println!("当前时间: {:?}", now);

    // 获取 UNIX TIMESTAMP
    let timestamp = now.duration_since(SystemTime::UNIX_EPOCH);
    println!("UNIX 时间戳: {:?}", timestamp);

    // 获取流逝的时间
    println!("流逝时间: {:?}", now.elapsed());

    // 时间的加减
    now.checked_add(Duration::from_secs(60));
}
```

## 第三方库 chrono

最后再来讲一下，如果你需要更复杂的一些时间处理的功能的话，那么就可以去使用这个第三方库 chrono。我们来看下 chrono 这个库它提供一些什么功能。直接看到这个 about，它其实非常的明显，就它提供什么？它除了 time 之外，它提供这个 date 功能，date 它就是日期，就是说你除了时间，我可能还会提供你像年月日或者是星期这些的 API。

我们来主要看一下，比如说它会提供这个 UTC 的一个时区，timezone 的一些功能。像我国的话，我们知道我们是在东八区，然后去求日本或者是英国、法国、美国这些时间，你就需要用不同的时间区域，然后来作为基准，然后这点的话，像那个 chrono 里面它也是会提供的。

当然的话，如果我们自己写代码，我不是很建议去使用这些 timezone，用这些高级功能，我不是很建议。为什么？因为它主要是你同样一份代码，你不同的人去看的话，你中间需要做一个转换，这个转换其实是非常容易出错的。我希望是说我们在代码里面，如果用到时间的话，尽量去使用 timestamp，因为 timestamp 这个东西，你在整个地球上，你无论哪个地方，它的 timestamp 都是一样的，就不会有差异。但是像 chrono 在里面，它其实也提供这个时区的一些切换，或者说选择了一些选项。

我们再来看下面，比如说再看一下它这个 Utc.ymd，Y 就是 year，M 就是 month，D 的话就是 day，它这样的话，它可以用一些比较简单的方法去创建一个时刻。

还有一些，我们来看一下，还有一些像这个 format，就时间的 format，其实就是说你一个时间或者说一个时刻，你给它 format 成一个人类可读的字符串。然后你在不同的网络协议里面，它是有不同的规范的，比较常见的一些规范，像是 RFC2822，它会长成这个样子，然后或者是 RFC3339，它会长成这个样子。像这种不同的时间格式，然后你在不同的协议里面，这不同的协议，它可能会使用不同的时间格式。2822 这个格式看着像是 HTTP 里面规定的，应该是 HTTP 里面规定的，然后像这个 3339 的话，也是一种比较常见的格式。

对了，Go 里面对各种 time format 写得比较详细，因为这些东西它都被 Go 写到标准库里面了，比如说 ANSI C 的 UnixDate，然后这个是 RubyDate，RFC822，然后 RFC822Z、RFC850、RFC1123，然后 RFC1123Z，然后 RFC3339，然后 RFC3339Nano，讲了这么几种格式都有。

后面还有一些吗？还有一些，比如说你从这种格式的字符串，给它去 from_str，它这个就是做那个从字符串转换到 Rust 里面这种数据结构，它这个 chrono 里面会提供的这些功能。它主要就是做一些日期相关的一些操作，不过说实话，其实也不一定用的很多。像我自己写代码的话，我主要不会太去处理日期这种数据，我自己在代码里面的话，我只会去写 timestamp 这么一种数据结构，不会去说去用什么日期，这个就仁者见仁智者见智了。
