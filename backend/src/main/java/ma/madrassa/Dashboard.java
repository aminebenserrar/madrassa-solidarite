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
        String filter=a.role().equals("BENEFICIAIRE")?" WHERE structure_id=?":"";
        Object[] args=a.role().equals("BENEFICIAIRE")?new Object[]{a.structureId()}:new Object[]{};
        var totals=db.one("SELECT COUNT(*) AS needs,COALESCE(SUM(CAST(requested AS BIGINT)),0) AS requested,COALESCE(SUM(received),0) AS received,COALESCE(SUM(reserved),0) AS reserved,COALESCE(SUM(CASE WHEN status='EN_ATTENTE' THEN 1 ELSE 0 END),0) AS waiting,COALESCE(SUM(CASE WHEN status='PARTIELLEMENT_SATISFAIT' THEN 1 ELSE 0 END),0) AS partial,COALESCE(SUM(CASE WHEN status='SATISFAIT' THEN 1 ELSE 0 END),0) AS satisfied FROM need_summary"+filter,args);
        var result=new LinkedHashMap<String,Object>(); result.put("totals",totals);
        for(String group:List.of("category","region","structure_name")) {
            result.put(group,db.jdbc.queryForList("SELECT "+group+" AS label,COUNT(*) AS needs,SUM(CAST(requested AS BIGINT)) AS requested,SUM(received) AS received,SUM(reserved) AS reserved FROM need_summary"+filter+" GROUP BY "+group+" ORDER BY received DESC",args));
        }
        return result;
    }
}
