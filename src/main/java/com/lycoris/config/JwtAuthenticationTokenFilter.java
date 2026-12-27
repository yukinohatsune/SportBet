package com.lycoris.config;

import com.lycoris.dto.response.LoginUser;
import com.lycoris.service.impl.TokenService;
import io.jsonwebtoken.Claims;
import jakarta.annotation.Resource;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * JWT认证令牌过滤器
 * 作用: 拦截所有HTTP请求, 从请求头中提取JWT token, 验证并且设置用户认证信息
 * 相当于系统的"安检员" - 检查每个访客的通行证(token), 验证通过就放行
 */
@Slf4j
@Component
public class JwtAuthenticationTokenFilter extends OncePerRequestFilter {
    @Resource
    private TokenService tokenService;

    /**
     * 过滤器的核心方法(每个请求都会执行)
     * 作用: 从请求头中提取JWT token, 验证用户信息, 设置security认证信息
     * @param request HTTP请求对象
     * @param response HTTP响应对象
     * @param chain 过滤器链(用于继续执行后续过滤器)
     * @throws ServletException Servlet异常
     * @throws IOException IO异常
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {

        String jwt = tokenService.getToken(request);

        if (StringUtils.hasText(jwt)) {
            try {
                // 1. 尝试解析 JWT
                Claims claims = tokenService.parseToken(jwt);
                String tokenId = claims.get("tokenId", String.class);

                // 2. ✅ 从 Redis 获取完整 LoginUser（包含角色权限）
                LoginUser loginUser = tokenService.getLoginUserByTokenId(tokenId);

                if (loginUser != null) {
                    // 3. 验证 loginUser 是否过期
                    tokenService.verifyToken(loginUser);

                    // 4. 滑动续期: 剩余 < 会话总时长25% 时刷新 (30天约剩7天触发, 12小时约剩3小时触发)
                    long jwtExpireTime = claims.getExpiration().getTime();
                    if (tokenService.needsRefresh(jwtExpireTime, loginUser)) {
                        // 刷新 JWT
                        String newJwt = tokenService.refreshJwt(tokenId, loginUser);
                        response.setHeader("X-New-Token", newJwt);
                        log.debug("JWT已刷新，剩余时间: {}分钟", (jwtExpireTime - System.currentTimeMillis()) / 1000 / 60);
                    }

//                    // axios 响应拦截器    前端需要在响应拦截器中处理新 Token：
//                    axios.interceptors.response.use(
//                            response => {
//                                  // 检查响应头中是否有新 Token
//                                  const newToken = response.headers['x-new-token']
//                                  if (newToken) {
//                                      // 保存新 Token
//                                      localStorage.setItem('token', newToken)
//                                      // 更新请求头的 Authorization
//                                      axios.defaults.headers.common['Authorization'] = 'Bearer ' + newToken
//                                  }
//                                  return response
//                              },
//                              error => Promise.reject(error)
//                      )


                    // 6. 设置认证信息
                    // ✅ 设置到 Spring Security 上下文
                    UsernamePasswordAuthenticationToken authenticationToken =
                            new UsernamePasswordAuthenticationToken(loginUser, null, loginUser.getAuthorities());
                    authenticationToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authenticationToken);
                }

            }catch (Exception e) {
                // 必须用 warn: DEBUG 默认不输出, 会导致 token 异常表现为"无声 401", 排查时无从下手
                log.warn("Token验证失败(按未登录处理): {}", e.getMessage());
                SecurityContextHolder.clearContext();
            }
        }

        chain.doFilter(request, response);
    }
}