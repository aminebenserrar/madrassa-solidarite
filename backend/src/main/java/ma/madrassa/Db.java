package ma.madrassa;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class Db {
    final JdbcTemplate jdbc;
    public Db(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public Map<String,Object> one(String sql, Object... args) {
        var rows = jdbc.queryForList(sql,args);
        if(rows.isEmpty()) throw new ApiError(404,"Ressource introuvable.");
        return rows.get(0);
    }
    public long insert(String table, String columns, Object... values) {
        String marks = String.join(",", Collections.nCopies(values.length,"?"));
        return jdbc.queryForObject("INSERT INTO "+table+" ("+columns+") OUTPUT INSERTED.id VALUES ("+marks+")",Long.class,values);
    }
    public static long number(Map<String,Object> row,String key) { return ((Number)row.get(key)).longValue(); }
    public static boolean flag(Map<String,Object> row,String key) { return Boolean.TRUE.equals(row.get(key)); }
}
