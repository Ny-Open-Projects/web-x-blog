# 9-5 Rust中的HashMap

HashMap 这个结构和 Vector 稍微有一点点像，但它们存储数据的方式不同。Vector 是把数据按照索引来存储的，而 HashMap 是把值按照一个叫做 key 的结构来存储的。

HashMap 的 key 类型可以非常多样，比如说可以是一个布尔值，也可以是一个整数，也可以是字符串，或者是任意其他类型，只要这个 key 实现了 Eq 和 Hash 这两个 trait。

与 Vector 一样，HashMap 也是可以动态调整大小的。如果一个 HashMap 里面存储的值比较多，原来申请的内存不够用了，它就会去扩展自己的内存，这样就可以装入更多的数据。如果一直在从 HashMap 里面删除数据，当删到一个临界值的时候，它就会把 HashMap 占用的内存缩小。因此 HashMap 使用的内存大小是动态的。

```mermaid
flowchart TD
    A["HashMap 按 key 存储 value"] --> B["insert 插入数据"]
    A --> C["get 获取数据"]
    A --> D["remove 删除数据"]
    A --> E["iter 迭代数据"]
    C --> F["返回 Option 类型"]
    E --> G["迭代结果没有顺序"]
    A --> H["内存大小动态调整"]
```

## 创建 HashMap

创建 HashMap 可以像下面这种方式：

```rust
fn main() {
    let map = HashMap::new();
    map.insert("key", "value");
}
```

这种方式会创建一个拥有默认大小的 HashMap，然后使用 insert 以 key、value 的形式往里面插入一些数据。

## 在代码中使用 HashMap

要在代码里面使用 HashMap，首先要做的事情就是把这个类型引入。HashMap 这个类型在 std::collections 里面。

下面以一张成绩单为例。成绩单里面的 key 是学生的名字，value 是这个学生的分数，分数是 0 到 100 的数字：

```rust
use std::collections::HashMap;

fn main() {
    let mut transcript: HashMap<&str, u32> = HashMap::new();
    transcript.insert("alice", 95);
    transcript.insert("bob", 92);
}
```

这里额外说明一下为什么分数是 0 到 100，数字类型却使用 u32 而不是 u8。u8 的范围是 0 到 255，表示一个 0 到 100 的数字看起来也没问题，一个 u8 才占一个字节，一个 u32 占了四个字节。但是写代码的时候不能仅仅因为数字是 0 到 100 就用 u8，还要去想一下分数后面可能的应用。比如说想去求全班的平均分，如果数据类型是 u32，可以直接把所有学生的分数加起来，然后再除以人数；但如果是 u8，把一个学生的分数和另外一个学生的分数相加的时候可能会溢出。第二点，像 u32 这种数据类型在 CPU 上面执行的速度其实是很快的，甚至比 u8 还快，因为 CPU 上面有直接支持 32 位整数的指令，比如说 32 位的加法、32 位的减法，这和现在用的是 64 位系统还是 32 位系统无关，无论在 64 位系统还是在 32 位系统上面，它的执行速度都是很快的，因为它们都有直接的指令来对应这些 32 位整数的算术运算。因此分数虽然是 0 到 100，但还是用 32 位比较好。

## 获取与删除数据

要从成绩单里面获取 alice 的分数，可以使用 get 方法。注意 get 的 key 的类型是引用类型，而 insert 的 key 不是引用类型，所以调用 get 的时候需要在 alice 前面加上引用符号。再看 get 的返回值，它是一个 Option，因此可以用 match 来处理：

```rust
match transcript.get(&"alice") {
    Some(score) => println!("alice: {}", score),
    None => println!("alice not found"),
}
```

可以看到现在打印出的是 alice 95，和上面插入的是一样的。如果再去 get 一个不存在的人，比如 jack，运行之后打印出来的就是 jack not found。

除了往里面插入数据，还可以删除数据，使用 remove 方法。remove 方法的 key 同样是一个引用，所以想要删除一个人，也要在前面加上引用符。把 alice 删掉之后，再去取 alice 的分数，现在就已经变成 alice not found 了。

## 迭代 HashMap

HashMap 还有一个非常常见的操作，就是迭代里面所有的 key 和 value，这也是写代码时很常见的一个操作。在 Rust 里面可以这么写：

```rust
for (name, score) in transcript.iter() {
    println!("{}: {}", name, score);
}
```

这里要注意 iter 的元素类型是 key 的引用和 value 的引用，也就是说 name 的类型是 &str 的引用，score 的类型是 u32 的引用。如果想直接取到 u32 的实际值，而不是用它的引用，可以在前面加上解引用符号，这样 score 就直接是一个 u32 了，name 也可以直接把 str 取出来。

## HashMap 没有顺序

HashMap 迭代出来的数据是没有顺序的。比如代码里插入了 jack、alice、bob 三个人，某次运行打印出来的是 jack、alice 和 bob，如果再多跑几次，顺序会变成 bob、jack、alice，或者 alice、bob、jack，每一次去跑的时候，迭代 HashMap 打印出来的数据顺序都不一样。这就是 HashMap 里面的一个特性：它里面存的数据是没有顺序的。这点一定要注意，不要觉得往 HashMap 里面存数据、迭代的时候，它会帮把顺序排好，并不会。像这点的话，其实和大多数语言是比较相近的，HashMap 里面就是没有顺序的。
