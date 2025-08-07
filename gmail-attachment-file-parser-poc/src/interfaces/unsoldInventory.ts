export interface IUnsoldInventory {
    _key: string,
    identifer: string,
    created_timestamp: Date,
    item_notes: [string],
    price: string,
    has_more_than_one_due_date: boolean,
    has_over_original_due_date: boolean,
    has_not_delivered: boolean,
    possible_causes: [string]
}

export interface IUnsoldInventories {
    more_than_one_due_dates: [IUnsoldInventory]
    over_original_due_date: [IUnsoldInventory]
    has_not_delivered: [IUnsoldInventory]
}

export interface IDOnlyUnsoldInventory {
    id: string
}