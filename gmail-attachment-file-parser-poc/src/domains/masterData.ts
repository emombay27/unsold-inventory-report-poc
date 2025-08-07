import {IMaster} from '../interfaces/masterData'
import csvToJson from 'csvtojson'
import { Base64 } from 'js-base64'
import { collections } from "../database/driver"
import * as dateUtil from '../dateUtil'

/**
 * Inserts all the raw data as separate documents 
 * @param rawData the raw data to convert/insert into the DB
 */
export async function bulkInsert(rawData: string) {
    let json: IMaster[] = await csvToJson().fromString(Base64.decode(rawData))
    json.forEach(record => {
        //replace the spaces and dashes and save it as seralized_inventory_num
        record.seralized_inventory_num = record["Item #"].replace(" ", "")
        record.seralized_inventory_num = record.seralized_inventory_num.replace("-", "")

        //if delivery date exists then update the field
        if(record["Created Date"]) {
            record.created_ts = dateUtil.reformatDate(record["Created Date"], record["CREATED TIME"])
        }
    })
    
    await collections.master.import(json, {type: 'documents'})
}