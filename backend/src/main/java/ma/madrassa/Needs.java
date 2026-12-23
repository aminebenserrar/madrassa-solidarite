package ma.madrassa;

import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Needs {
    final Db db;
    public Needs(Db db) { this.db=db; }
    public record NeedInput(@NotNull @Positive Long categoryId,@NotBlank @Size(max=150) String material,
        @NotNull @Size(max=2000) String description,@Min(1) @Max(1000000) int requested) {}
    public record CategoryInput(@NotBlank @Size(max=100) String label) {}
    @GetMapping("/categories") public List<Map<String,Object>> categories() { return db.jdbc.queryForList("SELECT * FROM categories ORDER BY label"); }
    @PostMapping("/admin/categories") @Transactional @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Map<String,Object> category(@Valid @RequestBody CategoryInput r) {
        Security.actor().requireRole("ADMIN"); long id=db.insert("categories","label",r.label().trim()); Audit.record(db,"CATEGORIE",id,"CREATION",r.label().trim()); return db.one("SELECT * FROM categories WHERE id=?",id);
    }
    @GetMapping("/regions") public List<String> regions() { return db.jdbc.queryForList("SELECT DISTINCT region FROM structures WHERE validated=1 ORDER BY region",String.class); }
    @GetMapping("/needs") public List<Map<String,Object>> list(@RequestParam(required=false) Long categoryId,
        @RequestParam(required=false) String region,@RequestParam(required=false) String status,@RequestParam(defaultValue="false") boolean mine,@RequestParam(defaultValue="false") boolean all,@RequestParam(defaultValue="false") boolean availableOnly) {
        var args=new ArrayList<Object>(); var sql=new StringBuilder("SELECT * FROM need_summary WHERE 1=1");
        if(all) Security.actor().requireRole("ADMIN");
        if(!mine && !all) sql.append(" AND publication_state='PUBLIE'");
        if(availableOnly) sql.append(" AND publication_state='PUBLIE' AND available>0");
        if(categoryId!=null) { sql.append(" AND category_id=?"); args.add(categoryId); }
        if(region!=null && !region.isBlank()) { sql.append(" AND region=?"); args.add(region); }
        if(status!=null && !status.isBlank()) { sql.append(" AND status=?"); args.add(status); }
        if(mine) { var a=Security.actor(); a.requireRole("BENEFICIAIRE"); sql.append(" AND structure_id=?"); args.add(a.structureId()); }
        sql.append(" ORDER BY id DESC"); return db.jdbc.queryForList(sql.toString(),args.toArray());
    }
    @GetMapping("/needs/{id}") public Map<String,Object> detail(@PathVariable long id) {
        var n=db.one("SELECT * FROM need_summary WHERE id=?",id);
        if("ARCHIVE".equals(n.get("publication_state"))) owner(n);
        return n;
    }
    private void owner(Map<String,Object> n) {
        var a=Security.actor();
        ApiError.require(a.role().equals("ADMIN") || (a.role().equals("BENEFICIAIRE") && a.structureId()==Db.number(n,"structure_id")),403,"Ce besoin ne vous appartient pas.");
    }
    @PutMapping("/needs/{id}") @Transactional
    public Map<String,Object> update(@PathVariable long id,@Valid @RequestBody NeedInput r) {
        var n=db.one("SELECT * FROM needs WITH (UPDLOCK,HOLDLOCK) WHERE id=?",id); owner(n);
        ApiError.require("PUBLIE".equals(n.get("publication_state")),409,"Un besoin archivé ne peut plus être modifié.");
        var totals=db.one("SELECT received,reserved FROM need_summary WHERE id=?",id);
        ApiError.require(r.requested()>=Db.number(totals,"received")+Db.number(totals,"reserved"),409,"La quantité demandée ne peut pas être inférieure au total reçu et réservé.");
        boolean history=db.jdbc.queryForObject("SELECT COUNT(*) FROM donations WHERE need_id=?",Integer.class,id)>0;
        ApiError.require(!history || (Objects.equals(n.get("material"),r.material().trim()) && Db.number(n,"category_id")==r.categoryId()),409,"Le matériel et la catégorie ne peuvent plus changer après une proposition de don.");
        db.one("SELECT id FROM categories WHERE id=?",r.categoryId());
        db.jdbc.update("UPDATE needs SET category_id=?,material=?,description=?,requested=? WHERE id=?",r.categoryId(),r.material().trim(),r.description().trim(),r.requested(),id);
        Audit.record(db,"BESOIN",id,"MODIFICATION",null); return detail(id);
    }
    @PostMapping("/needs/{id}/archive") @Transactional
    public Map<String,Object> archive(@PathVariable long id) {
        var n=db.one("SELECT * FROM needs WITH (UPDLOCK,HOLDLOCK) WHERE id=?",id); owner(n);
        ApiError.require("PUBLIE".equals(n.get("publication_state")),409,"Ce besoin est déjà archivé.");
        ApiError.require(db.jdbc.queryForObject("SELECT COUNT(*) FROM donations WHERE need_id=? AND status IN ('PROPOSE','ACCEPTE','EN_COLLECTE')",Integer.class,id)==0,409,"Résolvez les dons en cours avant d’archiver ce besoin.");
        db.jdbc.update("UPDATE needs SET publication_state='ARCHIVE' WHERE id=?",id);
        Audit.record(db,"BESOIN",id,"ARCHIVAGE",null); return detail(id);
    }
    @PostMapping("/needs") @ResponseStatus(org.springframework.http.HttpStatus.CREATED) @Transactional
    public Map<String,Object> create(@Valid @RequestBody NeedInput r) {
        var a=Security.actor(); a.requireRole("BENEFICIAIRE");
        var structure=db.one("SELECT validated FROM structures WITH (UPDLOCK,HOLDLOCK) WHERE id=?",a.structureId());
        ApiError.require(Db.flag(structure,"validated"),403,"Votre structure doit être validée avant de publier un besoin.");
        db.one("SELECT id FROM categories WHERE id=?",r.categoryId());
        long id=db.insert("needs","structure_id,category_id,material,description,requested",a.structureId(),r.categoryId(),r.material().trim(),r.description().trim(),r.requested());
        Audit.record(db,"BESOIN",id,"PUBLICATION",null);
        return detail(id);
    }
}
