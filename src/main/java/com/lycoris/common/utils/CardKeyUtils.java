package com.lycoris.common.utils;

import java.security.SecureRandom;

/**
 * 16 位卡密生成工具类（4-4-4-4 格式）
 * 生成格式：XXXX-XXXX-XXXX-XXXX
 */
public class CardKeyUtils {

    private static final SecureRandom RANDOM = new SecureRandom();

    private static final String DEFAULT_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    /**
     * 生成 16 位卡密（4-4-4-4 格式）
     * 格式：XXXX-XXXX-XXXX-XXXX
     * @return 卡密字符串
     */
    public static String generate() {
        StringBuilder cardKey = new StringBuilder();

        for (int i = 0; i < 4; i++) {
            if (i > 0) {
                cardKey.append("-");
            }
            for (int j = 0; j < 4; j++) {
                int index = RANDOM.nextInt(DEFAULT_CHARS.length());
                cardKey.append(DEFAULT_CHARS.charAt(index));
            }
        }

        return cardKey.toString();
    }

    /**
     * 生成批量卡密
     * @param count 生成数量
     * @return 卡密数组
     */
    public static String[] generateBatch(int count) {
        String[] cardKeys = new String[count];
        for (int i = 0; i < count; i++) {
            cardKeys[i] = generate();
        }
        return cardKeys;
    }

    /**
     * 验证卡密格式是否正确
     * @param cardKey 卡密
     * @return 格式合法返回 true，否则返回 false
     */
    public static boolean validate(String cardKey) {
        if (cardKey == null || cardKey.isEmpty()) {
            return false;
        }

        String cleanKey = cardKey.replace("-", "").toUpperCase();
        return cleanKey.length() == 16 && cleanKey.matches("^[A-Z0-9]+$");
    }
}
