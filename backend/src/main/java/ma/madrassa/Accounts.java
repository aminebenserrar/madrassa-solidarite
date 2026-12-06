package ma.madrassa;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.SecureRandom;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Accounts {
    private final Db db; private final PasswordEncoder passwords;
    public Accounts(Db db,PasswordEncoder passwords) { this.db=db; this.passwords=passwords; }
    public record Registration(@NotBlank @Size(max=150) String name,@Email @NotBlank @Size(max=254) String email,
        @NotBlank @Size(min=12,max=64) String password,@Pattern(regexp="DONATEUR|BENEFICIAIRE") @NotNull String role,
        @Size(max=150) String structureName,@Size(max=20) String structureType,@Size(max=100) String region,@Size(max=300) String address) {}
    public record Login(@Email @NotBlank String email,@NotBlank @Size(max=64) String password) {}
    public record Profile(@NotBlank @Size(max=150) String name,@NotNull @Size(max=30) String phone) {}
    public record PasswordChange(@NotBlank @Size(max=64) String currentPassword,@NotBlank @Size(min=12,max=64) String newPassword) {}
    public record Access(@NotNull Boolean active) {}
    static final String USER_VIEW="SELECT u.id,u.name,u.email,u.role,u.phone,u.active,u.structure_id,s.name AS structure_name,s.type AS structure_type,s.region,s.address,s.validated FROM users u LEFT JOIN structures s ON s.id=u.structure_id";

    @PostMapping("/auth/register") @ResponseStatus(org.springframework.http.HttpStatus.CREATED) @Transactional
    public Map<String,Object> register(@Valid @RequestBody Registration r) {
        Long sid=null;
        if(r.role().equals("BENEFICIAIRE")) {
            ApiError.require(r.structureName()!=null && !r.structureName().isBlank() && r.region()!=null && !r.region().isBlank() && r.address()!=null && !r.address().isBlank() && Set.of("ETABLISSEMENT","ASSOCIATION").contains(Objects.toString(r.structureType(),"")),400,"Renseignez le nom, le type, la région et l’adresse de la structure.");
            sid=db.insert("structures","name,type,region,address",r.structureName().trim(),r.structureType(),r.region().trim(),r.address().trim());
        }
        long id=db.insert("users","name,email,password_hash,role,structure_id",r.name().trim(),r.email().trim().toLowerCase(Locale.ROOT),passwords.encode(r.password()),r.role(),sid);
        return db.one(USER_VIEW+" WHERE u.id=?",id);
    }
    @PostMapping("/auth/login") @Transactional
    public Map<String,Object> login(@Valid @RequestBody Login r) {
        var rows=db.jdbc.queryForList("SELECT * FROM users WHERE email=?",r.email().trim().toLowerCase(Locale.ROOT));
        ApiError.require(!rows.isEmpty() && passwords.matches(r.password(),(String)rows.get(0).get("password_hash")) && Db.flag(rows.get(0),"active"),401,"Identifiants incorrects ou compte désactivé.");
        long id=Db.number(rows.get(0),"id");
        byte[] bytes=new byte[32]; new SecureRandom().nextBytes(bytes); String token=Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        db.jdbc.update("DELETE FROM sessions WHERE expires_at<SYSUTCDATETIME()");
        db.jdbc.update("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,DATEADD(hour,8,SYSUTCDATETIME()))",Security.hash(token),id);
        return Map.of("token",token,"user",db.one(USER_VIEW+" WHERE u.id=?",id));
    }
    @PostMapping("/logout") public Map<String,String> logout(@RequestHeader("Authorization") String header) {
        db.jdbc.update("DELETE FROM sessions WHERE token_hash=?",Security.hash(header.substring(7))); return Map.of("message","Déconnexion effectuée.");
    }
    @GetMapping("/me") public Map<String,Object> me() { return db.one(USER_VIEW+" WHERE u.id=?",Security.actor().id()); }
    @PutMapping("/me") public Map<String,Object> profile(@Valid @RequestBody Profile r) {
        db.jdbc.update("UPDATE users SET name=?,phone=? WHERE id=?",r.name().trim(),r.phone().trim(),Security.actor().id()); return me();
    }
    @PutMapping("/me/password") @Transactional public Map<String,String> password(@Valid @RequestBody PasswordChange r) {
        long id=Security.actor().id(); var u=db.one("SELECT password_hash FROM users WHERE id=?",id);
        ApiError.require(passwords.matches(r.currentPassword(),(String)u.get("password_hash")),400,"Mot de passe actuel incorrect.");
        db.jdbc.update("UPDATE users SET password_hash=? WHERE id=?",passwords.encode(r.newPassword()),id);
        db.jdbc.update("DELETE FROM sessions WHERE user_id=?",id); return Map.of("message","Mot de passe modifié. Reconnectez-vous.");
    }
    @GetMapping("/admin/users") public List<Map<String,Object>> users() { return db.jdbc.queryForList(USER_VIEW+" ORDER BY u.id DESC"); }
    @PutMapping("/admin/users/{id}/access") @Transactional
    public Map<String,String> access(@PathVariable long id,@Valid @RequestBody Access r) {
        var a=Security.actor(); a.requireRole("ADMIN");
        var u=db.one("SELECT role FROM users WHERE id=?",id);
        ApiError.require(!"ADMIN".equals(u.get("role")),403,"Les comptes administrateurs sont gérés en interne.");
        db.jdbc.update("UPDATE users SET active=? WHERE id=?",r.active(),id);
        if(!r.active()) db.jdbc.update("DELETE FROM sessions WHERE user_id=?",id);
        db.insert("access_events","author_id,target_user_id,action",a.id(),id,r.active()?"ACTIVATION":"DESACTIVATION");
        return Map.of("message","Accès mis à jour.");
    }
    @PutMapping("/admin/structures/{id}/validate") @Transactional
    public Map<String,String> validate(@PathVariable long id) {
        var a=Security.actor(); a.requireRole("ADMIN");
        ApiError.require(db.jdbc.update("UPDATE structures SET validated=1 WHERE id=? AND validated=0",id)==1,409,"Structure inexistante ou déjà validée.");
        db.insert("access_events","author_id,target_structure_id,action",a.id(),id,"VALIDATION_STRUCTURE");
        return Map.of("message","Structure validée.");
    }
    @GetMapping("/admin/access-history") public List<Map<String,Object>> accessHistory() {
        return db.jdbc.queryForList("SELECT e.*,u.name AS author FROM access_events e JOIN users u ON u.id=e.author_id ORDER BY e.id DESC");
    }
}
