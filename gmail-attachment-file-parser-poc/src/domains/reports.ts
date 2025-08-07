import * as UnsoldInventory from "./unsoldInventory";
import { db, collections } from "../database/driver"
import { aql } from "arangojs";
import { ArrayCursor } from "arangojs/lib/cjs/cursor";
import { IUnsoldInventory, IDOnlyUnsoldInventory } from "../interfaces/unsoldInventory";
import { IRawReport, IReport, IStats } from "../interfaces/reports";

/**
 * Runs a new report, replacing the latest and all of the problematic containers.
 * @param daysFrom An option that specifies how far back to search. Default is 90.
 * @returns {Promise<IReport>} The promise of the report
 */
export async function run(daysFrom: number | undefined): Promise<IReport>  {
    try {
        //truncate collection so fresh data can be inserted
        await UnsoldInventory.truncate()

        //query to get the raw report
        const result: IRawReport = await getRawReport(daysFrom)

        //update the containers with flags to indicate what issue they have
        //and get all the records
        await UnsoldInventory.upsertIssueFlags(result.unsold_inventories) 
        const allUnsoldInventory: [IUnsoldInventory] = await UnsoldInventory.all()

        //converts all of the records to have only the IDs in them
        const idOnlyList: IDOnlyUnsoldInventory[] = allUnsoldInventory.map(c => UnsoldInventory.convertToIdOnly(c))

        //store the report as the latest
        replaceLatest(result.date_run, result.stats, idOnlyList)

        return {stats: result.stats, unsold_inventory_ids: idOnlyList}
      } catch (err) {
        console.log(err)
      }

      return {}
}

export async function latest(): Promise<IReport> {
    const cursor:ArrayCursor = await db.query(
        aql`FOR report IN latest_report FILTER report._key == 'latest' RETURN report`, 
        {cache: true});

    return await cursor.next()
}

export async function save() {
    collections.master
}

async function getRawReport(daysFrom: number | undefined): Promise<IRawReport> {
    if(!daysFrom) {
        daysFrom = 30
    }

    const cursor:ArrayCursor = await db.query(
        aql`
            LET NOW = DATE_NOW()

            // Join the master and scheduler records by the identifier 
            // then collect the dates/notes and group by the identifer/delivery date.
            // This is only for the records that have been successful.

            LET collection = (FOR m IN master FILTER m.created_timestamp != null
            FOR s IN scheduler FILTER m.serialized_inventory_num == s.\`Check Digit\`
            AND DATE_DIFF(s.created_timestamp, NOW, 'd') <= ${daysFrom} 
            COLLECT inventory = m.serialized_inventory_num, created_ts = m.created_ts INTO group =
            { 'created_timestamp': s.created_ts, 'item_notes': s.\`Item Notes\` }
            RETURN { 'identifer': inventory, 'created_timestamp': created_ts, 'item_notes': UNIQUE(group[*].item_notes) } )
            
            LET total = COUNT(collection)
            
            // Identify the problems and put them as separate collections each.
            
            LET collect_more_than_one_due_dates = ( FOR c IN collection 
                FILTER LENGTH(c.due_date_timestamps) > 1  
                RETURN c )  

            LET collect_over_original_due_date = (FOR c IN collection 
                LET original_due_date = FIRST(c.due_date_timestamps) 
                FILTER DATE_DIFF(original_due_date, c.created_timestamp, 'd') > 1
                RETURN c )  
            
            LET collect_has_not_delievered = ( FOR c IN collection LET reformat_delivery_date = DATE_FORMAT(c.created_timestamp, "%m/%dd") 
                LET match_count = COUNT(
                    //Checks if the delivery date is in the notes
                    FOR note IN c.item_notes FILTER LIKE(note, CONCAT("%", CONCAT(reformat_delivery_date, "%"))) == true RETURN note 
                ) 
                FILTER match_count == 0 
                RETURN c )

            // The final return statement with stats and the problematic inventory identified.
            RETURN {
                'date_run': DATE_ISO8601(NOW),   
                'stats': { 'total': total,
                    'count_more_than_one_due_dates': COUNT(collect_more_than_one_due_dates),
                    'count_over_original_due_date': COUNT(collect_over_original_due_date),
                    'count_has_not_delivered': COUNT(collect_has_not_delivered) 
                },
                'unsold_inventory': {
                    'more_than_one_due_dates': collect_more_than_one_due_dates,
                    'over_original_due_date': collect_over_original_due_date,
                    'has_not_delivered': collect_has_not_delivered
                } 
            }`, 
        {cache: true}); //todo find out when cache expires

        return await cursor.next()
}

function replaceLatest(timestamp: string, stats: IStats, allUnsoldInventory: IDOnlyUnsoldInventory[] ) {
    collections.latest_report.replace({_key: "latest"}, {
        date: timestamp,
        stats: stats,
        allUnsoldInventory: allUnsoldInventory
    })
}