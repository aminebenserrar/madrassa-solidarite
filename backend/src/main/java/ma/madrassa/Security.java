package ma.madrassa;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.context.annotation.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class Security {
    public record Actor(long id,String role,Long structureId) {
        public void requireRole(String expected) { ApiError.require(expected.equals(role),403,"Action non autorisée pour ce rôle."); }
    }
    public static Actor actor() {
        var auth=SecurityContextHolder.getContext().getAuthentication();
        if(auth==null || !(auth.getPrincipal() instanceof Actor a)) throw new ApiError(401,"Connectez-vous pour continuer.");
        return a;
    }
    public static String hash(String token) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
        catch(NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    @Bean PasswordEncoder passwords() { return new BCryptPasswordEncoder(12); }
    @Bean SecurityFilterChain chain(HttpSecurity http,Db db) throws Exception {
        var filter=new OncePerRequestFilter() {
            @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain) throws ServletException,IOException {
                String header=req.getHeader("Authorization");
                if(header!=null && header.startsWith("Bearer ") && header.length()<200) {
                    var rows=db.jdbc.queryForList("SELECT u.id,u.role,u.structure_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>SYSUTCDATETIME() AND u.active=1",hash(header.substring(7)));
                    if(!rows.isEmpty()) {
                        var r=rows.get(0); var a=new Actor(Db.number(r,"id"),(String)r.get("role"),r.get("structure_id")==null?null:Db.number(r,"structure_id"));
                        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(a,null,List.of(new SimpleGrantedAuthority("ROLE_"+a.role()))));
                    }
                }
                chain.doFilter(req,res);
            }
        };
        return http.csrf(c->c.disable()).sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a->a.requestMatchers("/api/auth/**","/actuator/health").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.GET,"/api/needs","/api/needs/*","/api/categories","/api/regions","/api/structures").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN").anyRequest().authenticated())
            .exceptionHandling(e->e.authenticationEntryPoint((req,res,ex)->json(res,401,"Connectez-vous pour continuer."))
                .accessDeniedHandler((req,res,ex)->json(res,403,"Action non autorisée.")))
            .addFilterBefore(filter,UsernamePasswordAuthenticationFilter.class).build();
    }
    private static void json(HttpServletResponse r,int status,String message) throws IOException {
        r.setStatus(status); r.setContentType("application/json;charset=UTF-8"); r.getWriter().write("{\"message\":\""+message+"\"}");
    }
}
