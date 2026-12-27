package com.lycoris.common.utils;

import java.util.UUID;

/**
 * UUID 工具类，用于生成唯一标识符
 */
public class UuidUtils {

    /**
     * 生成不带连字符的 UUID（32 位）
     * @return 32 位 UUID 字符串
     */
    public static String get32UUID() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    /**
     * 生成带连字符的 UUID（36 位）
     * @return 36 位 UUID 字符串
     */
    public static String get36UUID() {
        return UUID.randomUUID().toString();
    }

}

