# 10-4 brainfuck 解释器实现

## 加载代码并创建 Interpreter

在我们把代码加载到 Rust 的程序里面之后，就可以开始创建解释器了。解释器是一个 Interpreter 结构体，结构体里面有一个 stack，用来表示 Brainfuck 里面无限长的纸带。整个流程是：main 函数先把源文件读入内存并转换成 Code，再把数据交给解释器，课程中 main 函数的写法如下：

```rust
mod opcode;
use opcode::{Opcode, Code};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().collect();
    let data = std::fs::read(&args[1])?;
    let code = Code::from(data);
    println!("{:?}", code.instrs);
    Ok(())
}
```

先把 main 函数里面的东西注释掉，然后给 Interpreter 创建一个 new 函数，让 stack 可以在 new 里面做一次初始化。stack 默认长度是 1，初始化的数据是 0，用的是 vec! 宏。vec! 在 Rust 里面经常用于 Vec 这种类型数据的初始化，可以简单写成 vec![0; 1] 的形式，需要注意的是中间用分号来分割，分号前面表示这个 Vec 里面的默认值，分号后面表示 Vec 的初始长度。

## run 函数与 pc、sp

Interpreter 创建好之后，给它实现一个叫做 run 的函数。run 接收一个 data，也就是 Vec<u8>，然后让它返回一个 Result，这表示 run 里面可能会出现一些数据错误。

在 run 里面首先做一次转换，把原始的 data 转换成 code，然后取一下 code 里面 instrs 的长度。接着定义两个变量：一个是 pc，它的意思叫 Program Counter，通常用于指示代码已经运行到哪里了，代表当前这个代码执行到哪一个指令；另一个是 sp，叫 stack pointer，指的是无限长纸带上面的指针位于哪里，也就是它的索引。这两个要记住并分清：pc 指的是代码目前已经执行到哪一个指令，sp 指的是无限长纸带上的指针位置。

## 解释器主循环

接下来做一个 loop。在解释器或编译器领域，这个 loop 叫解释器循环，或者叫解释器主循环，它是一个无限循环。当然可以在代码里面退出这个无限循环：首先判断，如果 pc 大于等于 code.instrs 的长度，说明代码已经结束了，已经执行到代码的最后，不需要再执行，于是使用 break 去结束这个循环。然后取得当前指令，也就是 code.instrs[pc]，用一个 match 去写各个 opcode 的分支。Opcode 总共有 8 个指令，因此 match 里面会有 8 个分支。

这里要注意一点：假设当前指令已经执行完了，就需要去执行下一个指令，因此要去做 pc 加 1；pc 加 1 之后会回到 loop 这里，判断是不是代码已经执行结束完了，然后再回去取下一个指令。这样一个循环就是一个解释器主循环，之后在这个主循环里面实现每一个指令的解析。

```mermaid
flowchart TD
    A["main 读取源文件并转成 Code"] --> B["Interpreter new 初始化 stack"]
    B --> C["run 中定义 pc 与 sp"]
    C --> D{"pc 大于等于 instrs 长度"}
    D -->|"是"| E["break 结束循环"]
    D -->|"否"| F["取当前指令 match opcode 分支"]
    F --> G["执行指令分支"]
    G --> H["pc 加一后回到循环判断"]
    H --> D
```

## 八个指令的实现

首先是 shr，写法是 sp 加等于 1。但要注意一个问题：stack 的初始长度是 1，sp 的初始值是 0，加完之后其实有可能超过 stack 的长度，因此在 sp 加完之后要做一个判断，如果 sp 等于 self.stack.len()，就在 stack 后面再加一个格子，push 一个 0。

shl 则是 sp 减等于 1，但这里也有一个问题要注意：如果当前 sp 已经等于 0 了，就不能再往左边走，因为纸带没有赋予负数的 index。所以 shl 只有 sp 不等于 0 的时候，才会去做 sp 减等于 1。

add 是对 self.stack[sp] 加等于 1，但同样要注意：stack 里面的值是 u8，u8 加 1 可能会出现溢出的问题，因此不能直接这么写，要用 Rust 里面的一个内置方法 overflowing_add，明确允许它溢出。overflowing_add 会返回一个元组，前面是 u8 的计算结果，后面还有一个 bool 表示是否发生了溢出。我们不需要后面那个数据，只需要前面的结果，直接取 .0 就可以了，这也是从元组里面取元素的一个方法。sub 是类似的，改成 overflowing_sub。

putchar 调用 stdout 的 write_all，把这个 u8 打印到标准输出里面。write_all 后面是一个 u8 的 slice，因此可以直接把 self.stack[sp] 包成一个 slice 传进去。

getchar 稍微麻烦一点点：要创建一个长度为 1 的 buf，然后使用 stdin 调用 read_exact，表示必须要从标准输入里面取得一个字符。buf 的长度是 1，因此它必须去取一个字符。取完这个字符之后，让 self.stack[sp] 等于 buf[0]，这样就把用户敲到的东西放到纸带上面去了。

还有 lb 和 rb，它们是 Brainfuck 里面的流程控制，直接对照规则来写：如果字节是 0，就跳到对应的后面一个位置；如果是右方括号且值不为 0，就跳到前面方括号的位置。同时因为前面已经把 jump table 算出来了，跳转其实比较简单：跳转改的是 pc，让 pc 等于 code.jump_table 里面登记的值。rb 则是值不等于 0x00 的时候才会跳转，pc 同样这么写。

## 调试与修复

解释器的主体写好之后进行测试：data 之后创建我们的解释器，run 直接传入 data 就可以了。这是我们写的第一个解释器，运行一下，可能会有 bug，必须先调试才会知道。果然有 bug，那么就对着它一点一点去改。第一个是手误，stack pointer 的名字叫 sp 而不叫 ps；还有判断代码结束的地方不应该是 data 的长度，因为 data 里面可能会包含不是 Brainfuck 8 个字符里面的一些字符，这些字符解释器是要忽略的，code 的长度不一定会等于 data 的长度，所以应该用 code.instrs 的长度；另外这里还写错了 code.instrs 取元素的下标。

改完之后运行 helloworld.bf，它输出了 helloworld。这就是我们实现的第一个 Brainfuck 解释器。
