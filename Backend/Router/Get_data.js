import express from "express"
import { accountTable } from "../src/db/schema.js"
import { inArray } from "drizzle-orm";

const router = express.Router()

router.get("/send_balance"  , async(req ,res) => {
    const {sender_account_number , reciever_account_number , amount} = req.body 

    const accounts= await db 
    .select(accountTable.account_balance)
    .from(accountTable)
    .where(inArray(accountTable.account_number , [
        sender_account_number ,
        reciever_account_number
    ]))
      
     old_account_balance
     
    
})