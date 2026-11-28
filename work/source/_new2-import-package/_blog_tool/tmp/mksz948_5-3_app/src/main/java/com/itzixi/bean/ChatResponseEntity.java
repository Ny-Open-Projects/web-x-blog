package com.itzixi.bean;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

/**
 * @ClassName ChatResponseEntity
 * @Author 风间影月
 * @Version 1.0
 * @Description ChatResponseEntity
 **/
@Data
@AllArgsConstructor
@NoArgsConstructor
@ToString
public class ChatResponseEntity {

    private String message;
    private String botMsgId;

}
