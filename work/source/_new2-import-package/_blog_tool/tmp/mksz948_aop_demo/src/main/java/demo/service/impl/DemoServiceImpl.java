package demo.service.impl;

import demo.service.DemoService;
import org.springframework.stereotype.Service;

@Service
public class DemoServiceImpl implements DemoService {

    @Override
    public String fast() {
        return "fast-ok";
    }

    @Override
    public String medium() {
        sleep(2400);
        return "medium-ok";
    }

    @Override
    public String slow() {
        sleep(3400);
        return "slow-ok";
    }

    private void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(e);
        }
    }
}
