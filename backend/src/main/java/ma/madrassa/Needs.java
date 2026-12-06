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
    @PostMapping("/admin/categories") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Map<String,Object> category(@Valid @RequestBody CategoryInput r) {
        Security.actor().requireRole("ADMIN"); long id=db.insert("categories","label",r.label().trim()); return db.one("SELECT * FROM categories WHERE id=?",id);
    }
    @GetMapping("/regions") public List<String> regions() { return db.jdbc.queryForList("SELECT DISTINCT region FROM structures WHERE validated=1 ORDER BY region",String.class); }
    @GetMapping("/needs") public List<Map<String,Object>> list(@RequestParam(required=false) Long categoryId,
        @RequestParam(required=false) String region,@RequestParam(required=false) String status,@RequestParam(defaultValue="false") boolean mine) {
        var args=new ArrayList<Object>(); var sql=new StringBuilder("SELECT * FROM need_summary WHERE 1=1");
        if(categoryId!=null) { sql.append(" AND category_id=?"); args.add(categoryId); }
        if(region!=null && !region.isBlank()) { sql.append(" AND region=?"); args.add(region); }
        if(status!=null && !status.isBlank()) { sql.append(" AND status=?"); args.add(status); }
        if(mine) { var a=Security.actor(); a.requireRole("BENEFICIAIRE"); sql.append(" AND structure_id=?"); args.add(a.structureId()); }
        sql.append(" ORDER BY id DESC"); return db.jdbc.queryForList(sql.toString(),args.toArray());
    }
    @GetMapping("/needs/{id}") public Map<String,Object> detail(@PathVariable long id) { return db.one("SELECT * FROM need_summary WHERE id=?",id); }
    @PostMapping("/needs") @ResponseStatus(org.springframework.http.HttpStatus.CREATED) @Transactional
    public Map<String,Object> create(@Valid @RequestBody NeedInput r) {
        var a=Security.actor(); a.requireRole("BENEFICIAIRE");
        var structure=db.one("SELECT validated FROM structures WITH (UPDLOCK,HOLDLOCK) WHERE id=?",a.structureId());
        ApiError.require(Db.flag(structure,"validated"),403,"Votre structure doit être validée avant de publier un besoin.");
        db.one("SELECT id FROM categories WHERE id=?",r.categoryId());
        long id=db.insert("needs","structure_id,category_id,material,description,requested",a.structureId(),r.categoryId(),r.material().trim(),r.description().trim(),r.requested());
        return detail(id);
    }
}
