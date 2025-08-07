import { db, collections } from "../database/driver";
import { IUnsoldInventory, IUnsoldInventories, IDOnlyUnsoldInventory } from "../interfaces/unsoldInventory";
import { ArrayCursor } from "arangojs/lib/cjs/cursor";

/**
 *  Get all records
 *  @returns {Promise<[IUnsoldInventory]>} The promise for all of the records
 */
export async function all(): Promise<[IUnsoldInventory]> {
    const cursor: ArrayCursor = await collections.unsold_inventory.all()
    return await cursor.all()
}

/**
 *   Find by the key
 *   @param {string} key
 *   @return {Promise<IUnsoldInventory>} The promise for the found container
*/
export async function find(key: string): Promise<IUnsoldInventory> {
    const cursor:ArrayCursor = await db.query(
        `FOR c IN inventory FILTER c._key == @key RETURN c`, {key: key});
    return await cursor.next()
}

/**
 *  Get all records that have more than one due dates
 *  @returns {Promise<[IUnsoldInventory]>} The promise for all of the records found
 */
export async function moreThanOneDueDates(): Promise<[IUnsoldInventory]> {
    const cursor: ArrayCursor = await db.query(`FOR c IN inventory FILTER c.has_more_than_one_due_date == true RETURN c`)
    return await cursor.all()
}

/**
 *  Get all records that is over the original due date
 *  @returns {Promise<[IUnsoldInventory]>} The promise for all of the records found
 */
export async function overOriginalDueDates(): Promise<[IUnsoldInventory]> {
    const cursor: ArrayCursor = await db.query(`FOR c IN inventory FILTER c.has_over_original_due_date == true RETURN c`)
    return await cursor.all()
}

/**
 *  Get all records where the delivery dates between Master and Scheduler are not sync
 *  @returns {Promise<[IUnsoldInventory]>} The promise for all of the records found
 */
export async function hasNotDelivered(): Promise<[IUnsoldInventory]> {
    const cursor: ArrayCursor = await db.query(`FOR c IN unsold_inventory FILTER c.has_not_delivered == true RETURN c`)
    return await cursor.all()
}

/** 
 *  Removes all the records
*/
export async function truncate() {
    await collections.unsold_inventory.truncate()
}

/** 
 * Converts a record to only have the Id in it
 * @param {IUnsoldInventory} 
 * @return {IDOnlyUnsoldInventory}
*/

export function convertToIdOnly(c:IUnsoldInventory): IDOnlyUnsoldInventory {
    return {id: c._key}
}

/**
 *   Upserts a record with the flag that indicates the issue 
 *       Flags:
 *       -Has more than one due date
 *       -Has missed the original due date
 *       -Did not actually get delivered
 *   @param {IUnsoldInventory[]} unsoldInventories The containers to upsert
*/
export async function upsertIssueFlags(unsoldInventories: IUnsoldInventories) {
    //upserting requires syncronization so we'll do each upsert one-by-one
    await upsertMoreThanOneDueDate(unsoldInventories.more_than_one_due_dates)
    await upsertOverOriginalDueDate(unsoldInventories.over_original_due_date) 
    await upsertNotDelivered(unsoldInventories.has_not_delivered)     
}

async function upsertMoreThanOneDueDate(inventory: IUnsoldInventory[]) {
    await upsertUnsoldInventory(inventory, "has_more_than_one_due_date")
}

async function upsertOverOriginalDueDate(inventory: IUnsoldInventory[]) {
    await upsertUnsoldInventory(inventory, "has_over_original_due_date")
}

async function upsertNotDelivered(inventory: IUnsoldInventory[]) {
    await upsertUnsoldInventory(inventory, "has_not_delivered")
}

 function upsertUnsoldInventory(inventory: IUnsoldInventory[], flag: string) {
    const query = `
        // find a record with the identifer to update
        UPSERT { identifer: @identifer }
        // when a record is not found, insert all of the data 
        INSERT { identifer: @identifer, ${flag}: true, 
            created_timestamp: @created_timestamp,   
            item_notes: @item_notes
        }
        // update the found record with the flag
        UPDATE { ${flag}: true }
        IN unsold_invetory
        OPTIONS { exclusive: true } // locks the collection for upserting
        `
    inventory.forEach( inventory => {
        const bindVars = {
            identifer: inventory.identifer,
            created_timestamp: inventory.created_timestamp,
            item_notes: inventory.item_notes,
        }
        db.query(query, bindVars)
    })
}