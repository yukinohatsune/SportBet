package com.lycoris.common.exception;

import com.lycoris.common.result.Result;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.context.support.DefaultMessageSourceResolvable;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import jakarta.validation.ConstraintViolation;

import org.springframework.security.access.AccessDeniedException;
import java.util.stream.Collectors;

/**
 * 全局异常处理器
 */
@Slf4j
@RestControllerAdvice //标识为全局控制器增强, 统一处理控制器层异常
public class GlobalExceptionHandler {
    /**
     * 处理 @Valid 参数校验异常（最常用）
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public Result<Void> handleMethodArgumentNotValidException(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors()
                .stream()
                .map(DefaultMessageSourceResolvable::getDefaultMessage)
                .collect(Collectors.joining("；"));

        log.warn("参数校验失败: {}", message);
        return Result.error(400, message);
    }
    /**
     * 处理方法参数上的约束校验异常（Spring 6.1+ 内建方法校验, 如 @RequestParam @Email）
     * 此类异常不会走 MethodArgumentNotValidException, 若不单独处理会落到底部兜底分支, 把 400 误报成 500
     */
    @ExceptionHandler(HandlerMethodValidationException.class)
    public Result<Void> handleHandlerMethodValidationException(HandlerMethodValidationException e) {
        String message = e.getAllValidationResults()
                .stream()
                .flatMap(result -> result.getResolvableErrors().stream())
                .map(MessageSourceResolvable::getDefaultMessage)
                .collect(Collectors.joining("；"));

        log.warn("参数校验失败: {}", message);
        return Result.error(400, message);
    }
    /**
     * 处理 @Validated 校验异常
     */
    @ExceptionHandler(ConstraintViolationException.class)
    public Result<Void> handleConstraintViolationException(ConstraintViolationException e) {
        String message = e.getConstraintViolations()
                .stream()
                .map(ConstraintViolation::getMessage)
                .collect(Collectors.joining("；"));

        log.warn("参数校验失败: {}", message);
        return Result.error(400, message);
    }
    /**
     * 处理请求体缺失或 JSON 格式错误
     * 属于客户端错误, 若不单独处理会被兜底成 500 "系统内部错误"
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public Result<Void> handleHttpMessageNotReadableException(HttpMessageNotReadableException e) {
        log.warn("请求体解析失败: {}", e.getMessage());
        return Result.error(400, "请求体缺失或格式错误");
    }
    /**
     * 处理唯一键冲突 (并发下先查重仍可能撞 uk_username / uk_email / uk_role_code)
     * 属于客户端提交了重复数据, 返回 400 而非 500
     */
    @ExceptionHandler(DuplicateKeyException.class)
    public Result<Void> handleDuplicateKeyException(DuplicateKeyException e) {
        String detail = e.getMessage() == null ? "" : e.getMessage();
        String message = "数据已存在，请勿重复提交";
        if (detail.contains("uk_username")) {
            message = "用户名已存在";
        } else if (detail.contains("uk_email")) {
            message = "邮箱已被注册";
        } else if (detail.contains("uk_role_code")) {
            message = "角色编码已存在";
        }
        log.warn("唯一键冲突: {}", message);
        return Result.error(400, message);
    }
    /**
     * 处理自定义业务异常
     * 当控制抛出BusinessException, 由此方法处理
     * @param e 业务异常对象
     * @return 返回统一格式的错误结果
     */
    @ExceptionHandler(BusinessException.class)
    public Result<Void> handleBusinessException(BusinessException e) {
        log.warn("业务异常: {}", e.getMessage());
        return Result.error(e.getCode(), e.getMessage());
    }
    /**
     * 处理权限不足异常
     */
    @ExceptionHandler(AccessDeniedException.class)
    @ResponseStatus(HttpStatus.FORBIDDEN)
    public Result<Void> handleAccessDeniedException(AccessDeniedException e) {
        log.warn("权限不足: {}", e.getMessage());
        return Result.error(403, "抱歉，您没有权限访问该接口");
    }
    /**
     * 处理未登录异常（Spring Security 自己的）
     */
    @ExceptionHandler(org.springframework.security.core.AuthenticationException.class)
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    public Result<Void> handleAuthenticationException(org.springframework.security.core.AuthenticationException e) {
        log.warn("未登录: {}", e.getMessage());
        return Result.error(401, "请先登录");
    }
    /**
     * 处理其他未知异常
     */
    @ExceptionHandler(Exception.class)
    public Result<Void> handleException(Exception e) {
        //打印异常堆栈信息, 便于调试和问题排查
        log.error("系统异常", e);
        return Result.error(500, "系统内部错误");
    }
}