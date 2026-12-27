package com.lycoris.service.impl;
import com.lycoris.dto.response.LoginUser;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Component
@Slf4j
public class TokenService {
    //令牌自定义标识: HTTP请求头中的携带的token字段名
    @Value("${token.header}")
    private String header;

    //令牌密钥 用于加密/解密token的字符串
    @Value("${token.secret}")
    private String secret;

    //普通用户令牌有效期(分钟), 默认30天
    @Value("${token.expireTime}")
    private int expireTime;

    //管理员(super/admin)令牌有效期(分钟), 默认12小时, 公共电脑场景缩短会话
    @Value("${token.adminExpireTime:720}")
    private int adminExpireTime;

    //JWT签名密钥: 将字符串secret转换成Key对象, 用于签名
    private Key secretKey;

    @Resource
    private RedisTemplate<String, Object> redisTemplate;

    // Redis Key前缀
    private static final String TOKEN_STATE_KEY = "token:state:";
    // 单设备登录: 登录时先踢全部旧会话, 集合正常情况下仅存活 1 个 tokenId
    private static final String USER_TOKENS_KEY = "user:tokens:";

    @PostConstruct //在Bean创建完成之后, 依赖注入完成后执行
    public void init() {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    // 创建Token
    public String createToken(LoginUser loginUser) {
        // 1. 获取userId和tokenId
        Long userId = loginUser.getUser().getId();
        String tokenId = UUID.randomUUID().toString().replace("-", "");

        // 2. 设置时间 (按角色决定会话时长: super/admin 12小时, 其余 30天)
        long now = System.currentTimeMillis();
        long expireMinutes = resolveExpireMinutes(loginUser);
        long expirationTime = now + TimeUnit.MINUTES.toMillis(expireMinutes);
        // 3.更新用户信息中的时间字段
        loginUser.setLoginTime(now); //登录时间
        loginUser.setExpireTime(expirationTime); //过期时间

        // 4. 创建JWT
        HashMap<String, Object> claims = new HashMap<>();
        claims.put("tokenId", tokenId);     // 只存tokenId和userId
        claims.put("userId", userId);
        String jwt = Jwts.builder()
                .setClaims(claims)
                .setIssuedAt(new Date(now))
                .setExpiration(new Date(expirationTime))
                .signWith(secretKey)
                .compact();

        // 单设备登录: 新登录即踢掉该用户所有旧会话, 同一时间只允许一个设备在线
        forceLogout(userId);

        storeTokenState(tokenId, loginUser, expireMinutes);

        return jwt;
    }
    // 从请求中获取LoginUser
    public LoginUser getLoginUser(HttpServletRequest request) {
        String jwt = getToken(request);
        if (!StringUtils.hasText(jwt)) {
            return null;
        }

        try {
            // 1. 解析JWT
            Claims claims = parseToken(jwt);
            String tokenId = claims.get("tokenId", String.class);
            Long userId = claims.get("userId", Long.class);
            if (tokenId == null || userId == null) {
                return null;
            }
            // 2. 从Redis获取用户状态
            String stateKey = TOKEN_STATE_KEY + tokenId;
            LoginUser loginUser = (LoginUser) redisTemplate.opsForValue().get(stateKey);
            if (loginUser == null) {
                return null;
            }

            // 3. 验证用户ID是否匹配
            if (!loginUser.getUser().getId().equals(userId)) {
                log.warn("Token用户ID不匹配: tokenId={}, jwtUserId={}, stateUserId={}",
                        tokenId, userId, loginUser.getUser().getId());
                return null;
            }

            return loginUser;

        } catch (Exception e) {
            log.error("解析Token失败: {}", e.getMessage());
            return null;
        }
    }
    // 通过 tokenId 获取 LoginUser（不依赖 JWT）
    public LoginUser getLoginUserByTokenId(String tokenId) {
        String stateKey = TOKEN_STATE_KEY + tokenId;
        return (LoginUser) redisTemplate.opsForValue().get(stateKey);
    }
    // 验证Token是否有效（给过滤器用）
    public void verifyToken(LoginUser loginUser) {
        if (loginUser == null) {
            throw new RuntimeException("用户信息为空");
        }
        // 检查是否过期
        long expireTime = loginUser.getExpireTime();
        long nowTime = System.currentTimeMillis();
        if (expireTime - nowTime <= 0) {
            throw new RuntimeException("token 已过期");
        }
    }
    // 登出
    public void logout(HttpServletRequest request) {
        String jwt = getToken(request);
        if (!StringUtils.hasText(jwt)) {
            return;
        }

        try {
            Claims claims = parseToken(jwt);
            String tokenId = claims.get("tokenId", String.class);
            Long userId = claims.get("userId", Long.class);

            // 删除Redis中的状态
            redisTemplate.delete(TOKEN_STATE_KEY + tokenId);

            // 退出时从集合中移除当前 token (单设备语义下集合会清空)
            if (userId != null) {
                redisTemplate.opsForSet().remove(USER_TOKENS_KEY + userId, tokenId);
            }

            // 清除SecurityContext
            SecurityContextHolder.clearContext();
            log.info("用户 {} 登出成功，tokenId: {}", userId, tokenId);
        } catch (Exception e) {
            log.error("登出失败: {}", e.getMessage());
        }
    }
    // 强制用户下线（修改密码、封号时调用）: 踢掉该用户全部设备
    public void forceLogout(Long userId) {
        String userTokensKey = USER_TOKENS_KEY + userId;
        Set<Object> tokenIds = redisTemplate.opsForSet().members(userTokensKey);

        if (tokenIds != null && !tokenIds.isEmpty()) {
            // 删除所有设备的Token状态
            List<String> stateKeys = tokenIds.stream()
                    .map(id -> TOKEN_STATE_KEY + id)
                    .toList();
            redisTemplate.delete(stateKeys);
            // 删除用户Token集合
            redisTemplate.delete(userTokensKey);
            log.info("强制用户 {} 下线，共{}个设备，tokenIds: {}", userId, tokenIds.size(), tokenIds);
        }
    }

    // 在过滤器中统一处理 Token 刷新
    // 刷新 JWT（不刷新 Redis 中的用户信息）
    public String refreshJwt(String tokenId, LoginUser loginUser) {
        long now = System.currentTimeMillis();
        long expireMinutes = resolveExpireMinutes(loginUser);
        long newExpireTime = now + TimeUnit.MINUTES.toMillis(expireMinutes); // 按角色时长滑动续期

        // 更新 LoginUser 中的过期时间
        loginUser.setExpireTime(newExpireTime);

        storeTokenState(tokenId, loginUser, expireMinutes);

        // 生成新 JWT
        HashMap<String, Object> claims = new HashMap<>();
        claims.put("tokenId", tokenId);
        claims.put("userId", loginUser.getUser().getId());

        return Jwts.builder()
                .setClaims(claims)
                .setIssuedAt(new Date(now))
                .setExpiration(new Date(newExpireTime))
                .signWith(secretKey)
                .compact();
    }
    // 存储Token状态
    private void storeTokenState(String tokenId, LoginUser loginUser, long expireMinutes) {
        String stateKey = TOKEN_STATE_KEY + tokenId;
        redisTemplate.opsForValue().set(stateKey, loginUser, expireMinutes, TimeUnit.MINUTES);

        // 单设备语义下集合通常仅含当前 tokenId; 保留 Set 结构以兼容登录踢人/并发竞态下的多成员情况
        String userTokensKey = USER_TOKENS_KEY + loginUser.getUser().getId();
        redisTemplate.opsForSet().add(userTokensKey, tokenId);
        redisTemplate.expire(userTokensKey, expireMinutes, TimeUnit.MINUTES);
    }

    /**
     * 按角色决定会话时长(分钟): super/admin → adminExpireTime, 普通用户 → expireTime
     * roles 来自 DB role_code (小写): super / admin / normal
     */
    private long resolveExpireMinutes(LoginUser loginUser) {
        List<String> roles = loginUser.getRoles();
        if (roles != null && (roles.contains("admin") || roles.contains("super"))) {
            return adminExpireTime;
        }
        return expireTime;
    }

    /**
     * JWT 是否需要滑动刷新: 剩余时间 < 会话总时长的 25%
     * (30天会话约剩7天触发, 12小时会话约剩3小时触发)
     */
    public boolean needsRefresh(long jwtExpirationMillis, LoginUser loginUser) {
        long ttlMillis = TimeUnit.MINUTES.toMillis(resolveExpireMinutes(loginUser));
        return jwtExpirationMillis - System.currentTimeMillis() < ttlMillis / 4;
    }
    // 从请求中获取Token
    public String getToken(HttpServletRequest request) {
        String token = request.getHeader(header);
        if (!StringUtils.hasText(token)) {
            return null;
        }
        // 去掉首尾空白/换行: 复制粘贴的 header 常带尾随空白, 会导致签名解析失败而静默 401
        token = token.trim();
        if (token.startsWith("Bearer ")) {
            return token.substring(7).trim();
        }
        return token;
    }
    // 解析JWT
    public Claims parseToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(secretKey)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }
}
