import java.util.ArrayList;
import java.util.List;

/**
 * 用最小代码演示六层技术架构的两条纪律：
 * 1. 单向依赖：上层只知道相邻下层，不知道更底层；
 * 2. 逐层传递：一次请求沿着层链向下走，结果沿原路向上返回。
 */
public class LayeredStackDemo {

    /** 记录调用链，便于观察请求经过的层 */
    static List<String> callChain = new ArrayList<>();

    /** 每一层都实现同一个协议，只持有相邻下层的引用 */
    interface Layer {
        void handle(String request);
    }

    static class ApplicationLayer implements Layer {   // 应用层：面向用户的产品形态
        private final Layer next;
        ApplicationLayer(Layer next) { this.next = next; }
        public void handle(String request) {
            callChain.add("应用层        : 组织产品功能 -> " + request);
            next.handle(request);
        }
    }

    static class AppTechLayer implements Layer {       // 应用技术层：Agent/RAG/Prompt 等关键技术
        private final Layer next;
        AppTechLayer(Layer next) { this.next = next; }
        public void handle(String request) {
            callChain.add("应用技术层    : 组装提示词与检索上下文");
            next.handle(request);
        }
    }

    static class ModelLayer implements Layer {         // 模型层：LLM 等模型提供推理能力
        private final Layer next;
        ModelLayer(Layer next) { this.next = next; }
        public void handle(String request) {
            callChain.add("模型层        : LLM 生成推理结果");
            next.handle(request);
        }
    }

    static class InfraLayer implements Layer {         // 云原生层 + 基础设施层：承载与算力
        InfraLayer() { }
        public void handle(String request) {
            callChain.add("云原生/基础设施层: 容器调度并供给 GPU 算力");
        }
    }

    public static void main(String[] args) {
        Layer stack = new ApplicationLayer(
                new AppTechLayer(
                        new ModelLayer(
                                new InfraLayer())));
        stack.handle("帮我总结这份企业知识库文档");
        for (String line : callChain) {
            System.out.println(line);
        }
    }
}
