/**
 * 用最小数值实验演示 LoRA（Low-Rank Adaptation）低参微调的核心思想：
 * 微调不直接改动预训练权重 W（全参），而是冻结 W，
 * 训练一对低秩矩阵 A（n×r）与 B（r×n），等效更新为 W' = W + A·B。
 * 可训练参数从 n×n 降到 2×n×r，且原始能力（W 部分原封不动）得以保留。
 * 纯 JDK 实现，无第三方依赖；示例矩阵为确定性取值，结果可复现。
 */
public class LoraInsightDemo {

    static double[][] matMul(double[][] A, double[][] B) {
        double[][] C = new double[A.length][B[0].length];
        for (int i = 0; i < A.length; i++)
            for (int k = 0; k < B.length; k++)
                for (int j = 0; j < B[0].length; j++)
                    C[i][j] += A[i][k] * B[k][j];
        return C;
    }

    public static void main(String[] args) {
        int n = 8;   // 用 8×8 的权重矩阵示意（真实大模型是千亿级参数）
        int r = 2;   // LoRA 秩（rank），远小于 n

        // 冻结的预训练权重 W（全参微调要更新它的全部 n*n 个参数）
        double[][] W = new double[n][n];
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                W[i][j] = ((i * n + j) % 7) * 0.1 - 0.2;

        // 低秩适配器：可训练的只有 A 与 B
        double[][] A = new double[n][r];
        double[][] B = new double[r][n];
        for (int i = 0; i < n; i++)
            for (int k = 0; k < r; k++)
                A[i][k] = ((i + k) % 3) * 0.1;
        for (int k = 0; k < r; k++)
            for (int j = 0; j < n; j++)
                B[k][j] = ((k + j) % 4) * 0.05;

        // 微调后的等效权重 W' = W + A·B（推理时用 W'，效果等价于“调过参的模型”）
        double[][] AB = matMul(A, B);
        double[][] Wp = new double[n][n];
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                Wp[i][j] = W[i][j] + AB[i][j];

        System.out.println("权重矩阵规模           : " + n + "x" + n);
        System.out.println("全参微调需更新参数数   : " + (n * n));
        System.out.println("低参微调需更新参数数   : A(" + n + "x" + r + ") + B(" + r + "x" + n
                + ") = " + (n * r) + " + " + (r * n) + " = " + (2 * n * r));
        System.out.println("可训练参数占全参比例   : "
                + String.format("%.1f", 100.0 * 2 * n * r / (n * n)) + "%");
        double absDeltaSum = 0;
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                absDeltaSum += Math.abs(AB[i][j]);
        System.out.println("全矩阵更新量均值|A·B|  : "
                + String.format("%.4f", absDeltaSum / (n * n)));
        System.out.println("等效更新生效(W[0][1] -> W'[0][1]) : "
                + String.format("%.4f", W[0][1]) + " -> " + String.format("%.4f", Wp[0][1]));
    }
}
