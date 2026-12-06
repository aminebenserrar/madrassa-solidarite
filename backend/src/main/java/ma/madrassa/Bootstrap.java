package ma.madrassa;

import org.springframework.boot.CommandLineRunner;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component @org.springframework.core.annotation.Order(0)
public class Bootstrap implements CommandLineRunner {
    final Db db; final PasswordEncoder passwords;
    @Value("${app.admin-email}") String email;
    @Value("${app.admin-password}") String password;
    public Bootstrap(Db db,PasswordEncoder passwords) { this.db=db; this.passwords=passwords; }
    @Override @Transactional public void run(String... args) {
        if(db.jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE role='ADMIN'",Integer.class)==0) {
            if(password.length()<12 || password.length()>64) throw new IllegalStateException("ADMIN_PASSWORD doit contenir de 12 à 64 caractères.");
            db.insert("users","name,email,password_hash,role","Administration",email.trim().toLowerCase(java.util.Locale.ROOT),passwords.encode(password),"ADMIN");
        }
    }
}
