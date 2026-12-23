package ma.madrassa;

final class Audit {
    private Audit() {}
    static void record(Db db,String entity,long id,String action,String reason) {
        db.insert("action_events","author_id,entity_type,entity_id,action,reason",Security.actor().id(),entity,id,action,reason);
    }
}
