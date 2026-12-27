package com.lycoris.common.exception;

/**
 * 自定义业务异常类
 * 用于处理业务逻辑中的异常情况, 并且可携带错误码和错误信息
 */
public class BusinessException extends RuntimeException{
    private int code;

    public BusinessException(String message) {
        super(message);
        this.code = 400;  // 默认错误码为400 (客户端可纠正的业务错误); 服务端失败请用 BusinessException(500, ...)
    }

    public BusinessException(int code, String message) {
        super(message);
        this.code = code;
    }

    public void setCode(int code) {
        this.code = code;
    }

    public int getCode() {
        return code;
    }

}