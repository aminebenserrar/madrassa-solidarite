package ma.madrassa;

import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboard")
public class Dashboard {
    final Db db;
    public Dashboard(Db db) { this.db=db; }
    @GetMapping public Map<String,Object> dashboard() {
        var a=Security.actor();
        if(a.role().equals("DONATEUR")) {
            var totals=db.one("SELECT COUNT(*) AS proposals,COALESCE(SUM(CASE WHEN d.accepted IS NOT NULL THEN 1 ELSE 0 END),0) AS accepted,COALESCE(SUM(CASE WHEN d.status='REFUSE' THEN 1 ELSE 0 END),0) AS rejected,COALESCE(SUM(CASE WHEN d.status='ANNULE' THEN 1 ELSE 0 END),0) AS cancelled,COALESCE(SUM(CASE WHEN d.status IN ('ACCEPTE','EN_COLLECTE') THEN 1 ELSE 0 END),0) AS ongoing,COALESCE(SUM(CASE WHEN d.status='DISTRIBUE' THEN 1 ELSE 0 END),0) AS completed,COALESCE(SUM(CAST(r.quantity AS BIGINT)),0) AS received FROM donations d LEFT JOIN receipts r ON r.donation_id=d.id WHERE d.donor_id=?",a.id());
            return Map.of("totals",totals);
        }
        String filter=a.role().equals("BENEFICIAIRE")?" WHERE structure_id=?":"";
        Object[] args=a.role().equals("BENEFICIAIRE")?new Object[]{a.structureId()}:new Object[]{};
        var totals=db.one("SELECT COUNT(*) AS needs,COALESCE(SUM(CAST(requested AS BIGINT)),0) AS requested,COALESCE(SUM(received),0) AS received,COALESCE(SUM(reserved),0) AS reserved,COALESCE(SUM(CASE WHEN status='EN_ATTENTE' THEN 1 ELSE 0 END),0) AS waiting,COALESCE(SUM(CASE WHEN status='PARTIELLEMENT_SATISFAIT' THEN 1 ELSE 0 END),0) AS partial,COALESCE(SUM(CASE WHEN status='SATISFAIT' THEN 1 ELSE 0 END),0) AS satisfied FROM need_summary"+filter,args);
        var result=new LinkedHashMap<String,Object>(); result.put("totals",totals);
        for(String group:List.of("category","region","structure_name")) {
            result.put(group,db.jdbc.queryForList("SELECT "+group+" AS label,COUNT(*) AS needs,SUM(CAST(requested AS BIGINT)) AS requested,SUM(received) AS received,SUM(reserved) AS reserved FROM need_summary"+filter+" GROUP BY "+group+" ORDER BY received DESC",args));
        }
        totals.put("incoming",db.jdbc.queryForObject("SELECT COUNT(*) FROM donations d JOIN needs n ON n.id=d.need_id"+(a.role().equals("BENEFICIAIRE")?" WHERE n.structure_id=?":""),Integer.class,args));
        if(a.role().equals("ADMIN")) {
            result.put("attention",db.one("SELECT (SELECT COUNT(*) FROM structures WHERE validation_status='EN_ATTENTE') AS structures,(SELECT COUNT(*) FROM donations WHERE status='PROPOSE') AS proposals,(SELECT COUNT(*) FROM donations d WHERE status='ACCEPTE' AND NOT EXISTS(SELECT 1 FROM operations o WHERE o.donation_id=d.id AND o.type='COLLECTE')) AS collections,(SELECT COUNT(*) FROM donations d WHERE status='EN_COLLECTE' AND NOT EXISTS(SELECT 1 FROM operations o WHERE o.donation_id=d.id AND o.type='DISTRIBUTION' AND o.completed_at IS NOT NULL)) AS distributions,(SELECT COUNT(*) FROM donations d WHERE status='EN_COLLECTE' AND EXISTS(SELECT 1 FROM operations o WHERE o.donation_id=d.id AND o.type='DISTRIBUTION' AND o.completed_at IS NOT NULL)) AS receipts"));
        }
        return result;
    }
}
