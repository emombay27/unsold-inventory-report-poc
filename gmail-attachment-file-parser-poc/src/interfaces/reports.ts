import { IUnsoldInventory, IUnsoldInventories, IDOnlyUnsoldInventory } from "./unsoldInventory";


export interface IReport {
    stats?: IStats
    unsold_inventory?: IUnsoldInventory
    unsold_inventory_ids?: IDOnlyUnsoldInventory[]
}

export interface IRawReport {
    date_run: string
    stats: IStats
    unsold_inventories: IUnsoldInventories
}


export interface IStats {
    total: number,
    count_more_than_one_due_dates: number,
    count_over_original_due_date: number,
    count_has_not_delivered: number
}