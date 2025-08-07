import {IScheduler} from '../interfaces/schedulerData'
import * as XLSX from 'xlsx'
import * as dateUtil from '../dateUtil'
import { collections } from "../database/driver";


/**
 * Inserts all the raw data as separate documents 
 * @param rawData the raw data to convert/insert into the DB
 * @param dateSent the date the notification was sent out
 */
export async function bulkInsert(rawData: string, dateSent: string | null) {
    let bytes = Buffer.from(rawData, "base64")
    let wb: XLSX.WorkBook = XLSX.read(bytes)
    let json: IScheduler[] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]])
    json.forEach( record => {
        record.due_ts = dateUtil.reformatDate(record.Due, null)
        if(dateSent) {
            record.intake_date = dateSent
        }
    })

    await collections.scheduler.import(json, {type: 'documents'})
}