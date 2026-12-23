package ma.madrassa;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component @Order(10)
public class DemoData implements CommandLineRunner {
    final Db db; final PasswordEncoder passwords;
    @Value("${app.demo-enabled}") boolean enabled;
    @Value("${app.demo-password}") String password;
    public DemoData(Db db,PasswordEncoder passwords) { this.db=db; this.passwords=passwords; }
    @Override @Transactional public void run(String... args) {
        if(!enabled || db.jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email='donateur@madrassa.local'",Integer.class)>0) return;
        if(password.length()<12 || password.length()>64) throw new IllegalStateException("DEMO_PASSWORD doit contenir de 12 à 64 caractères.");
        String hash=passwords.encode(password);
        db.insert("users","name,email,password_hash,role","Salma — Donatrice démo","donateur@madrassa.local",hash,"DONATEUR");
        long school=structure("École Atlas","ETABLISSEMENT","Marrakech-Safi","Route d’Ourika, Al Haouz",true,"ecole@madrassa.local",hash);
        long association=structure("Association Un Livre, Un Avenir","ASSOCIATION","Casablanca-Settat","Quartier Hay Hassani, Casablanca",true,"association@madrassa.local",hash);
        structure("École Les Oliviers","ETABLISSEMENT","Fès-Meknès","Route de Sefrou, Fès",false,"attente@madrassa.local",hash);
        long south=structure("École Tifaouine","ETABLISSEMENT","Souss-Massa","Centre de Taroudant",true,"souss@madrassa.local",hash);
        need(school,"Fournitures scolaires","Cahiers 96 pages",100,"Pour accompagner 50 élèves à la rentrée. Cahiers à grands carreaux, neufs ou en très bon état.");
        need(association,"Livres et manuels","Livres pour notre bibliothèque",80,"Albums jeunesse et livres de lecture en français et en arabe, adaptés aux 6–12 ans.");
        need(south,"Matériel informatique","Ordinateurs portables",12,"Ordinateurs fonctionnels avec chargeur pour les ateliers d’initiation au numérique.");
        need(school,"Mobilier scolaire","Tables et chaises de classe",25,"Mobilier solide, adapté aux élèves du primaire.");
        need(south,"Fournitures scolaires","Cartables pour la rentrée",45,"Des cartables résistants pour les élèves des villages voisins.");
        need(association,"Équipement pédagogique","Kits de géométrie",30,"Règles, équerres, compas et rapporteurs pour les ateliers de soutien scolaire.");
    }
    private long structure(String name,String type,String region,String address,boolean validated,String email,String hash) {
        long id=db.insert("structures","name,type,region,address,validated,validation_status",name,type,region,address,validated,validated?"VALIDEE":"EN_ATTENTE");
        db.insert("users","name,email,password_hash,role,structure_id",name,email,hash,"BENEFICIAIRE",id); return id;
    }
    private void need(long structure,String category,String material,int requested,String description) {
        long categoryId=db.jdbc.queryForObject("SELECT id FROM categories WHERE label=?",Long.class,category);
        db.insert("needs","structure_id,category_id,material,description,requested",structure,categoryId,material,description,requested);
    }
}
