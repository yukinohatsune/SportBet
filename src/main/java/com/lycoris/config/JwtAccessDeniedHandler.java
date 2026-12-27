package com.lycoris.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lycoris.common.result.Result;
import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * 权限不足处理器
 * 当用户已登录但没有访问某个接口的权限时，返回JSON格式的错误信息
 */
@Slf4j
@Component
public class JwtAccessDeniedHandler implements AccessDeniedHandler {

    @Resource
    private ObjectMapper objectMapper;

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException {
        log.warn("权限不足 - 用户尝试访问: {} {}, 错误信息: {}",
                request.getMethod(),
                request.getRequestURI(),
                accessDeniedException.getMessage());

        // 1. 设置HTTP状态码为403 (权限不足)
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);

        // 2. 设置响应内容为JSON
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

        // 3. 设置字符编码
        response.setCharacterEncoding("UTF-8");

        // 4. 构建统一的错误响应
        String jsonResponse = objectMapper.writeValueAsString(Result.error(403, "抱歉，您没有权限访问该接口"));

        // 5. 写入响应体
        response.getWriter().println(jsonResponse);
    }
}