# 10-3 brainfuck opcode 定义

## 写解释器的约定步骤

接下来实际写下 Brainfuck 的解释器。其实单单 Brainfuck 的解释器，说难它其实也不是特别难，因为实现解释器本身的工作量不多，最难的是后面 JIT 的部分，解释器部分还是相对简单的。

像写解释器或者编译器，都有一些约定俗成的步骤。通常来讲，如果要实现一门语言，第一步可能是先去定义它的 Opcode。如果是 C 或者 Rust 这种人类可读的语言，它们的特点是会用一些关键字，第一步应该是 tokenize，也就是把人类可读的代码文本转换成电脑可以识别的一系列 token。但是像 Brainfuck 的话，它本身就只由 8 个字符组成，我们不需要去做复杂的 tokenize，可以直接去定义它的 Opcode。

## 用枚举定义八个符号

这门语言总共只有 8 个可以使用的字符，因此表示这些字符，最好用枚举来表示。以 SHR 为例，令 SHR 等于 0x3e。SHR 是 shift right 的意思，表示要往右边移一位；0x3e 则是向右的尖括号的 ASCII 值。在 Python 里面可以比较方便地把一个字符取出 ASCII 值来：用 ord 函数把尖括号填进去，再用 hex 把它转换成十六进制，得到的就是 0x3e。后面往左的尖括号也可以同样取一下 ASCII 值，它是 0x3c，令其等于 SHL，也就是 shift left。

加法符号 add 的值是 0x2b，减法 sub 的值是 0x2d。点号的含义是 output the byte at the datapoint，即输出数据指针指向的字节，它要把一个字符输出到屏幕，所以直接用 C 里面的函数名 putchar 作为它的名字；逗号则用 getchar，这也是 C 里面的两个函数名字。剩下 lb 和 rb 分别表示左方括号和右方括号，值分别是 0x5b 和 0x5d。这样一来，就把这门语言的八个符号在代码里面定义好了。

## 从 u8 到 Opcode 的转换

接下来还要做一个转换。运行代码的时候，解释器运行的代码来自本地的一个文件，从文件里面读取到的内容是 u8，但我们现在需要的是 Opcode，因此要把 u8 的数据转换成 Opcode 的数据。为此写一个 From 实现来做这次类型转换，意思是 Opcode 可以从 u8 转换过来，当然转换函数还是需要自己写的，直接用一个 match：如果是 0x3e，那么返回 Opcode::SHR；如果是 0x3c，返回 Opcode::SHL；然后是 0x2b、0x2d、0x2e、0x2c、0x5b、0x5d，分别对应 ADD、SUB、PUTCHAR、GETCHAR、LB、RB。

这个转换函数覆盖了正常字符到 Opcode 的转换，但是 u8 的范围是 0-255，不仅仅只有这八个符号，因此最后把除以上八种情况之外的所有其他情况都归结到最后一种情况，直接 unreachable!() 让程序退出。这说明代码里面有问题，程序无法解析。

## Code 结构与 jump table

现在我们有了 Opcode，把它导入 main 函数里面，尝试编译一下，没有编译错误。最后做一个测试：实际把一段代码从文件读到 Rust 代码里面。使用 hello world 这种代码，在 Brainfuck 项目下面创建一个资源文件 res/hello_world.bf，把 Brainfuck 的 hello world 代码写进去。现在希望程序能读取这个 Brainfuck 源文件，并用 Opcode 表示出来。

由于 Opcode 已经定义好了，可以定义一个新的类型 Code 结构体，它里面有两个成员。第一个成员是指令 instrs，它是一个 Vec，里面的内容就是 Opcode。同时还要写一个 jump table，它是一个 HashMap。写 jump table 的目的主要是为了加速 Brainfuck 语言的执行：Brainfuck 里面的流程跳转使用左方括号和右方括号来完成，而左方括号和右方括号永远是一对，因此如果代码读到左方括号，就可以提前知道它的右方括号在哪个位置；读到右方括号的时候，就可以提前知道它的左方括号在哪个位置，这样会让代码执行的速度变快。如果没有提前获知，拿到左方括号并且完成判断之后想进行跳转，就要一个一个往后面去查代码，速度会比较慢。因此在代码进行解析的时候，提前把它们的配对关系写到 jump table 里面。

## 解析源代码生成指令

然后实现 Code 的 from 函数，它会从 Vec<u8> 转换成自己，并返回一个 Result，表明这个转换过程可能会出现问题，错误类型是 Box<dyn Error>。这里面的逻辑比较简单：第一步先定义一个字典，把所有的 Opcode 都填到这个字典里面。这个字典的目的主要是判断 data 里面的数据一定在字典里面，如果不在字典里面，说明源代码写错了，它主要就是确保 data 里面的每一个 u8 都是八种情况里面的一种。

然后就可以生成指令了，指令的类型是 Vec<Opcode>。这里用一下 Rust 函数式编程的东西：data.iter() 的意思是把 Vec<u8> 类型的 data 转换成一个迭代器；在迭代器里面做一个 filter，保证 x 在这个字典里面，如果 x 不在字典里面，就忽略 x，把错误的字符忽略掉；再给它做一个 map，用 Opcode::from 把每个 x 转换成 Opcode；最后 collect，把迭代器收集成 Vec<Opcode>。

```mermaid
flowchart TD
    A["源文件读取为 Vec u8"] --> B["Code from 函数"]
    B --> C["字典判断每个 u8 是否合法"]
    C --> D["filter 忽略非法字符"]
    D --> E["map 用 Opcode from 转换"]
    E --> F["collect 生成 instrs 指令序列"]
    B --> G["jump table 记录左右方括号配对"]
```

## 读取命令行参数

这时候会碰到一个报错：main 里面要用问号表达式，所以让 main 去返回一个 Result，这样就可以在 main 里面使用问号表达式了。要注意如果 main 有返回值，一定要在 main 的最后返回一个 Ok(()). 然后从命令行里面取得命令行参数，标准方式是 std::env::args().collect()，把命令行参数转换成一个 Vec。args 里面下标为 1 的才是第一个参数，因为第 0 个参数是这个可执行文件自己。

写代码的时候发现 Rust Analyzer 不给代码提示，重启一下 Rust Analyzer 就恢复正常。接着用 std::fs::read 读取 args[1]，得到源文件的 data，再做 Code::from(data)。每次写 opcode::Code 这样的前缀有点麻烦，于是把 opcode 模块里面的 Opcode 枚举以及 Code 结构体直接 use 到 main 里面，这样就不需要再加 opcode 前缀，直接写 Code::from(data)，然后用 println!("{:?}", code.instrs) 把 code 打印出来。因为 Code::from 返回 Result，所以这里用问号表达式。

运行时报错：Opcode 没有实现 Debug。想用 {:? 打印出来，就需要它实现 Debug，于是给它自动派生 #[derive(Debug)]。再次运行又报错：没有实现 Copy。这个时候不去克隆它，直接拿它的引用就可以了。cargo build 成功之后，在 target/debug 下面找到 brainfuck 可执行文件，传入 hello world 文件运行，就可以看到代码里面取得的解析之后的程序在代码里面的表示。
