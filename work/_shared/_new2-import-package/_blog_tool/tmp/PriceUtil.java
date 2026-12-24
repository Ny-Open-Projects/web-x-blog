import java.math.BigDecimal;
import java.math.RoundingMode;

public class PriceUtil {
    // 价格以“分”存储（如 39900），界面展示需要转成“元”
    public static String fenToYuan(int fen) {
        return new BigDecimal(fen)
                .divide(new BigDecimal(100), 2, RoundingMode.HALF_UP)
                .stripTrailingZeros().toPlainString();
    }

    public static void main(String[] args) {
        int[] samples = {39900, 12900, 50, 0};
        for (int fen : samples) {
            System.out.println(fen + " 分 -> " + fenToYuan(fen) + " 元");
        }
    }
}
