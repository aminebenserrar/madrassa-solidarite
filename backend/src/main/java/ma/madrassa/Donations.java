package ma.madrassa;

import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/donations")
public class Donations {
    final Db db;
    public Donations(Db db) { this.db=db; }
    public record Proposal(@NotNull @Positive Long needId,@Min(1) @Max(1000000) int quantity,@Pattern(regexp="[a-fA-F0-9-]{36}") String requestId) {}
    public record Reason(@NotBlank @Size(max=1000) String reason) {}
    public record Quantity(@Min(1) @Max(1000000) int quantity) {}
    public record Operation(@NotNull @Pattern(regexp="COLLECTE|DISTRIBUTION") String type,
        @NotBlank @Size(max=300) String location,@NotNull Instant scheduledAt) {}
    static final String VIEW="SELECT d.*,n.material,n.structure_id,s.name AS structure_name,s.region,u.name AS donor_name,COALESCE(r.quantity,0) AS received FROM donations d JOIN needs n ON n.id=d.need_id JOIN structures s ON s.id=n.structure_id JOIN users u ON u.id=d.donor_id LEFT JOIN receipts r ON r.donation_id=d.id";

    @GetMapping public List<Map<String,Object>> list() {
        var a=Security.actor();
        if(a.role().equals("ADMIN")) return db.jdbc.queryForList(VIEW+" ORDER BY d.id DESC");
        return db.jdbc.queryForList(VIEW+(a.role().equals("DONATEUR")?" WHERE d.donor_id=?":" WHERE n.structure_id=?")+" ORDER BY d.id DESC",a.role().equals("DONATEUR")?a.id():a.structureId());
    }
    @GetMapping("/{id}") public Map<String,Object> detail(@PathVariable long id) {
        var d=db.one(VIEW+" WHERE d.id=?",id); checkOwner(d);
        d.put("need",db.one("SELECT * FROM need_summary WHERE id=?",d.get("need_id")));
        d.put("events",db.jdbc.queryForList("SELECT e.*,u.name AS author FROM donation_events e JOIN users u ON u.id=e.author_id WHERE donation_id=? ORDER BY e.id",id));
        d.put("operations",db.jdbc.queryForList("SELECT o.*,u.name AS author FROM operations o JOIN users u ON u.id=o.author_id WHERE donation_id=? ORDER BY o.id",id));
        d.put("receipt",db.jdbc.queryForList("SELECT r.*,u.name AS author FROM receipts r JOIN users u ON u.id=r.author_id WHERE donation_id=?",id));
        return d;
    }
    private void checkOwner(Map<String,Object> d) {
        var a=Security.actor();
        ApiError.require(a.role().equals("ADMIN") || (a.role().equals("DONATEUR") && a.id()==Db.number(d,"donor_id")) || (a.role().equals("BENEFICIAIRE") && a.structureId()==Db.number(d,"structure_id")),403,"Ce don ne vous appartient pas.");
    }
    @PostMapping @ResponseStatus(org.springframework.http.HttpStatus.CREATED) @Transactional
    public Map<String,Object> propose(@Valid @RequestBody Proposal r) {
        var a=Security.actor(); a.requireRole("DONATEUR");
        db.one("SELECT id FROM needs WITH (UPDLOCK,HOLDLOCK) WHERE id=?",r.needId());
        if(r.requestId()!=null) {
            var existing=db.jdbc.queryForList("SELECT id,need_id,proposed FROM donations WHERE donor_id=? AND request_id=?",a.id(),r.requestId());
            if(!existing.isEmpty()) {
                var previous=existing.get(0);
                ApiError.require(Db.number(previous,"need_id")==r.needId() && Db.number(previous,"proposed")==r.quantity(),409,"Cette confirmation a déjà été utilisée pour une autre proposition.");
                return detail(Db.number(previous,"id"));
            }
        }
        var n=db.one("SELECT * FROM need_summary WHERE id=?",r.needId());
        ApiError.require("PUBLIE".equals(n.get("publication_state")) && Db.number(n,"available")>0,409,"Ce besoin est archivé, satisfait ou entièrement réservé.");
        long id=db.insert("donations","need_id,donor_id,proposed,request_id",r.needId(),a.id(),r.quantity(),r.requestId());
        event(id,null,"PROPOSE"); return detail(id);
    }
    /** Every mutation of a donation acquires its parent need first. UPDLOCK serializes
     * reservations even with READ_COMMITTED_SNAPSHOT; HOLDLOCK lasts until commit.
     * There is no in-memory mutex: separate API processes share the same SQL lock. */
    private Map<String,Object> lock(long id) {
        long needId=Db.number(db.one("SELECT need_id FROM donations WHERE id=?",id),"need_id");
        db.one("SELECT id FROM needs WITH (UPDLOCK,HOLDLOCK) WHERE id=?",needId);
        return db.one("SELECT d.*,n.structure_id FROM donations d WITH (UPDLOCK,HOLDLOCK) JOIN needs n ON n.id=d.need_id WHERE d.id=?",id);
    }
    private void event(long id,String oldStatus,String newStatus) {
        db.insert("donation_events","donation_id,old_status,new_status,author_id",id,oldStatus,newStatus,Security.actor().id());
        Audit.record(db,"DON",id,newStatus,null);
    }
    private void transition(long id,String oldStatus,String next) {
        db.jdbc.update("UPDATE donations SET status=? WHERE id=?",next,id); event(id,oldStatus,next);
    }
    @PostMapping("/{id}/accept") @Transactional
    public Map<String,Object> accept(@PathVariable long id,@Valid @RequestBody Quantity r) {
        Security.actor().requireRole("ADMIN"); var d=lock(id);
        ApiError.require("PROPOSE".equals(d.get("status")),409,"Seul un don proposé peut être accepté.");
        var n=db.one("SELECT available,publication_state FROM need_summary WHERE id=?",d.get("need_id"));
        ApiError.require("PUBLIE".equals(n.get("publication_state")),409,"Ce besoin est archivé.");
        ApiError.require(r.quantity()<=Db.number(d,"proposed") && r.quantity()<=Db.number(n,"available"),409,"Quantité supérieure à la proposition ou au disponible. Choisissez une acceptation partielle.");
        db.jdbc.update("UPDATE donations SET accepted=?,status='ACCEPTE' WHERE id=?",r.quantity(),id);
        event(id,"PROPOSE","ACCEPTE");
        return detail(id);
    }
    @PostMapping("/{id}/operations") @ResponseStatus(org.springframework.http.HttpStatus.CREATED) @Transactional
    public Map<String,Object> plan(@PathVariable long id,@Valid @RequestBody Operation r) {
        Security.actor().requireRole("ADMIN"); var d=lock(id);
        ApiError.require(("COLLECTE".equals(r.type())?"ACCEPTE":"EN_COLLECTE").equals(d.get("status")),409,"Planifiez la collecte après acceptation, puis la distribution après collecte effective.");
        ApiError.require(db.jdbc.queryForObject("SELECT COUNT(*) FROM operations WHERE donation_id=? AND type=?",Integer.class,id,r.type())==0,409,"Cette opération existe déjà. Reprogrammez-la si nécessaire.");
        ApiError.require(r.scheduledAt().isAfter(Instant.parse("2020-01-01T00:00:00Z")) && r.scheduledAt().isBefore(Instant.parse("2100-01-01T00:00:00Z")),400,"Date hors limites.");
        db.insert("operations","donation_id,type,location,scheduled_at,author_id",id,r.type(),r.location().trim(),Timestamp.from(r.scheduledAt()),Security.actor().id());
        Audit.record(db,"DON",id,r.type()+"_PLANIFIEE",r.location().trim());
        return detail(id);
    }
    @PostMapping("/{id}/operations/{operationId}/complete") @Transactional
    public Map<String,Object> complete(@PathVariable long id,@PathVariable long operationId) {
        Security.actor().requireRole("ADMIN"); var d=lock(id);
        var o=db.one("SELECT * FROM operations WHERE id=? AND donation_id=?",operationId,id);
        ApiError.require(o.get("completed_at")==null,409,"Cette opération est déjà réalisée.");
        ApiError.require(db.jdbc.queryForObject("SELECT COUNT(*) FROM operations WHERE donation_id=? AND type=? AND completed_at IS NOT NULL",Integer.class,id,o.get("type"))==0,409,"Une opération de ce type a déjà été réalisée.");
        boolean collection="COLLECTE".equals(o.get("type"));
        ApiError.require((collection?"ACCEPTE":"EN_COLLECTE").equals(d.get("status")),409,"Les opérations doivent suivre l’ordre collecte puis distribution.");
        // A real operation may happen before its planned time; keep both timestamps.
        db.jdbc.update("UPDATE operations SET completed_at=SYSUTCDATETIME() WHERE id=?",operationId);
        Audit.record(db,"DON",id,o.get("type")+"_REALISEE",null);
        if(collection) transition(id,"ACCEPTE","EN_COLLECTE");
        return detail(id);
    }
    @PostMapping("/{id}/reject") @Transactional
    public Map<String,Object> reject(@PathVariable long id,@Valid @RequestBody Reason r) {
        Security.actor().requireRole("ADMIN"); var d=lock(id);
        ApiError.require("PROPOSE".equals(d.get("status")),409,"Seule une proposition peut être refusée.");
        close(id,d,"REFUSE",r.reason()); return detail(id);
    }
    @PostMapping("/{id}/cancel") @Transactional
    public Map<String,Object> cancel(@PathVariable long id,@Valid @RequestBody Reason r) {
        var a=Security.actor(); var d=lock(id); checkOwner(d);
        ApiError.require(a.role().equals("DONATEUR") || a.role().equals("ADMIN"),403,"Annulation non autorisée.");
        boolean proposed="PROPOSE".equals(d.get("status"));
        boolean accepted="ACCEPTE".equals(d.get("status"));
        ApiError.require(proposed || (a.role().equals("ADMIN") && accepted),409,"Annulation possible avant acceptation, ou par l’administration avant toute collecte effective.");
        ApiError.require(db.jdbc.queryForObject("SELECT COUNT(*) FROM operations WHERE donation_id=? AND completed_at IS NOT NULL",Integer.class,id)==0,409,"Du matériel a déjà été pris en charge : la réception doit clôturer le don.");
        close(id,d,"ANNULE",r.reason()); return detail(id);
    }
    private void close(long id,Map<String,Object> d,String next,String reason) {
        db.jdbc.update("UPDATE donations SET status=? WHERE id=?",next,id);
        db.insert("donation_events","donation_id,old_status,new_status,author_id,reason",id,d.get("status"),next,Security.actor().id(),reason.trim());
        Audit.record(db,"DON",id,next,reason.trim());
    }
    @PutMapping("/{id}/operations/{operationId}") @Transactional
    public Map<String,Object> reschedule(@PathVariable long id,@PathVariable long operationId,@Valid @RequestBody Operation r) {
        Security.actor().requireRole("ADMIN"); var d=lock(id);
        var o=db.one("SELECT * FROM operations WHERE id=? AND donation_id=?",operationId,id);
        ApiError.require(o.get("completed_at")==null && Set.of("ACCEPTE","EN_COLLECTE").contains(d.get("status")),409,"Seule une opération non réalisée d’un don actif peut être reprogrammée.");
        ApiError.require(r.type().equals(o.get("type")),400,"Le type de l’opération ne peut pas être modifié.");
        ApiError.require(r.scheduledAt().isAfter(Instant.parse("2020-01-01T00:00:00Z")) && r.scheduledAt().isBefore(Instant.parse("2100-01-01T00:00:00Z")),400,"Date hors limites.");
        db.jdbc.update("UPDATE operations SET location=?,scheduled_at=? WHERE id=?",r.location().trim(),Timestamp.from(r.scheduledAt()),operationId);
        Audit.record(db,"DON",id,r.type()+"_REPROGRAMMEE",o.get("scheduled_at")+" à "+r.scheduledAt()+" ; "+r.location().trim());
        return detail(id);
    }
    @PostMapping("/{id}/receive") @Transactional
    public Map<String,Object> receive(@PathVariable long id,@Valid @RequestBody Quantity r) {
        var a=Security.actor(); a.requireRole("BENEFICIAIRE"); var d=lock(id);
        ApiError.require(a.structureId()==Db.number(d,"structure_id"),403,"Seule la structure destinataire peut confirmer cette réception.");
        ApiError.require("EN_COLLECTE".equals(d.get("status")),409,"Réception déjà confirmée ou collecte non effectuée.");
        ApiError.require(r.quantity()<=Db.number(d,"accepted"),409,"La réception ne peut pas dépasser la quantité acceptée.");
        ApiError.require(db.jdbc.queryForObject("SELECT COUNT(*) FROM operations WHERE donation_id=? AND type='DISTRIBUTION' AND completed_at IS NOT NULL",Integer.class,id)>0,409,"L’administrateur doit enregistrer la remise du matériel avant la confirmation.");
        db.insert("receipts","donation_id,quantity,author_id",id,r.quantity(),a.id());
        transition(id,"EN_COLLECTE","DISTRIBUE");
        return detail(id);
    }
}
