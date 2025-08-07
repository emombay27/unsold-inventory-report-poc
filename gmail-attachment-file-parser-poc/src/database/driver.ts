import { Database } from "arangojs";

export const db = new Database({
    url: ["http://"+process.env.DB_HOST+":"+process.env.DB_PORT],

})

if(process.env.DB_NAME) {
    db.useDatabase(process.env.DB_NAME)
    if(process.env.DB_USERNAME && process.env.DB_PASSWORD){
        db.useBasicAuth(process.env.USERNAME, process.env.DB_PASSWORD)
    }
}

export const collections = {
    unsold_inventory: db.collection("unsold_inventory"),
    latest_report: db.collection("latest_report"),
    master: db.collection("masterTemp"), 
    scheduler: db.collection("schedulerTemp") 
}
