package com.itzixi.service;

import com.itzixi.bean.ChatEntity;

/**
 * 验证工程中仅保留本节相关方法；仓库中的 ChatService 还包含 doChat、doChatRagSearch 等
 */
public interface ChatService {

    /**
     * @Description: 基于searxng的实时联网搜索
     * @Author 风间影月
     * @param chatEntity
     */
    public void doInternetSearch(ChatEntity chatEntity);
}
