import Koa from "koa"
import Router from "koa-router";
import * as GmailService from "./services/gmailApi"
import * as Report from "./domains/reports"
import * as IUnsoldInventory from './domains/unsoldInventory'
import { IReport } from "./interfaces/reports"
import { gmail_v1 } from 'googleapis'
import * as SchedulerData from './domains/schedulerData'
import * as MasterData from './domains/masterData'


const app = new Koa()
const router = new Router()

router.get( "/reports/run", async ( ctx: Koa.Context ) => {
    let report: IReport = await Report.run(ctx.query.daysFrom)
    ctx.body = report
} );

router.get( "/reports/latest", async ( ctx: Koa.Context ) => {
    ctx.body = await Report.latest()
} );

router.get("/unsoldInventory", async ( ctx: Koa.Context ) => {
    ctx.body = await IUnsoldInventory.all()
} );

router.get("/unsoldInventories/:id", async ( ctx: Koa.Context ) => {
    ctx.body = await IUnsoldInventory.find(ctx.params.id)
} );

router.get("/unsoldInventories/moreThanOneDueDates", async ( ctx: Koa.Context ) => {
    ctx.body = await IUnsoldInventory.moreThanOneDueDates()
} );

router.get("/unsoldInventories/overOriginalDueDates", async ( ctx: Koa.Context ) => {
    ctx.body = await IUnsoldInventory.overOriginalDueDates()
} );

router.get("/unsoldInventories/hasNotDelivered", async ( ctx: Koa.Context ) => {
    ctx.body = await IUnsoldInventory.hasNotDelivered()
} );

router.get("/master/sync", async ( ctx: Koa.Context ) => {
    const gmail: gmail_v1.Gmail =  await GmailService.generate()
    let notification: GmailService.INotification = await GmailService.getNotificationData(gmail, true)
    if(notification.rawData) {
        await MasterData.bulkInsert(notification.rawData)
    }
    
    ctx.status = 200
})

router.get("/scheduler/sync", async ( ctx: Koa.Context ) => {
    const gmail: gmail_v1.Gmail =  await GmailService.generate()
    let notification: GmailService.INotification = await GmailService.getNotificationData(gmail, false)
    if(notification.rawData) {
        await SchedulerData.bulkInsert(notification.rawData, notification.dateSent)
    }
    ctx.status = 200
})

app.use(router.routes()).use(router.allowedMethods())

app.use(async (ctx, next) => {
    try {
        await next();
    }

    catch (err) {
        ctx.status = 500;
        ctx.message = err.message || "Sorry, an error has occurred.";
    }
});

// start the Express server
app.listen(process.env.APP_PORT)
console.log( `server started at ${ process.env.APP_PORT }` )




