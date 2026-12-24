package demo;

import demo.service.DemoService;
import jakarta.annotation.Resource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DemoController {

    @Resource
    private DemoService demoService;

    @GetMapping("/fast")
    public String fast() {
        return demoService.fast();
    }

    @GetMapping("/medium")
    public String medium() {
        return demoService.medium();
    }

    @GetMapping("/slow")
    public String slow() {
        return demoService.slow();
    }
}
