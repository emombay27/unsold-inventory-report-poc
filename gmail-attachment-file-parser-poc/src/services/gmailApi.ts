import { google, gmail_v1 } from 'googleapis'
//import { Base64 } from 'js-base64'
import { OAuth2Client } from 'google-auth-library'
import * as GoogleAuth from './googleAuth'
import { GaxiosResponse } from 'gaxios'

// If modifying these scopes, delete token.json.
const SCOPE = ['https://www.googleapis.com/auth/gmail.readonly',
                'https://www.googleapis.com/auth/gmail.modify']
// The file token.json stores the user's access and refresh tokens, and is
// created automatically when the authorization flow completes for the first
// time.

const UNREAD_LABEL = 'UNREAD'

// Load client secrets from a local file.
export async function generate(): Promise<gmail_v1.Gmail> {
  let auth: OAuth2Client | undefined
  try {
      auth  = await GoogleAuth.authorize(SCOPE)
  } catch(err) {
    console.log(err)
  }

  return google.gmail({version: 'v1', auth});
}

export interface INotification {
  rawData: string | null
  dateSent: string | null
}

export async function getNotificationData(gmail: gmail_v1.Gmail, isPrimary: boolean): Promise<INotification> {
  let query: string = getMessageQuery(isPrimary)
  let messageResultsResp = await gmail.users.messages.list({
    userId: 'me',
    //labelIds: [UNREAD_LABEL], <-- todo only read unread
    q: query,
    maxResults: 1
  })
  
  // if we have a new Message then read the attachment data from the messageResp's multi-part payload
  if(messageResultsResp) {

    let messages = messageResultsResp.data.messages

    //validate there's a new message
    if(messages && messages.length > 0 && messages[0] && messages[0].id) {

      let messageResp =  await getMessage(gmail, messages[0].id)
      if(messageResp && messageResp.data.payload) {
        //console.log(messageResp.headers)
        let payload: gmail_v1.Schema$MessagePart = messageResp.data.payload
        if(payload.parts && payload.parts.length > 1) {
          let rawData: string | null = null
          let dateSent: string | null = await readDateFromHeaders(payload.headers)          
          //the attachment is the payload part 1
          let attachment: gmail_v1.Schema$MessagePartBody | undefined = payload.parts[1].body
          if(attachment && attachment.attachmentId) {
            rawData = await getAttachment(gmail, messages[0].id, attachment.attachmentId)
            return {rawData: rawData, dateSent: dateSent}  
          }

          return {rawData: "no data found", dateSent: null}
        }
      }
    }
  }

  return { rawData: "no data found", dateSent: null}
}

function readDateFromHeaders(headers: gmail_v1.Schema$MessagePartHeader[] | undefined): Promise<string> {
  return new Promise<string>(function(resolve, reject) {
    if(headers) {
      headers.forEach(header => {
        if("Date" == header.name && header.value ) {
         resolve (new Date(header.value).toISOString())
        } 
      })
    }
    reject("Date not found")
  }) 
}

async function getMessage(gmail: gmail_v1.Gmail, messageId: string): Promise<GaxiosResponse<gmail_v1.Schema$Message>> {
  return await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full'
    })
}

async function getAttachment(gmail: gmail_v1.Gmail, messageId: string,  attachmentId: string): Promise<string> {
  let data: string = ""
  let attachmentResp = await gmail.users.messages.attachments.get({
    userId: 'me',
    messageId: messageId,
    id: attachmentId })

    //console.log(attachmentResp)
  if(attachmentResp.data.data) {
    data = attachmentResp.data.data
  }

  return data    
}

export function removeUnreadLabel(gmail: gmail_v1.Gmail, messageId: string | undefined) {
  gmail.users.messages.modify({
    userId: 'me',
    id: messageId,
    requestBody: {removeLabelIds: [UNREAD_LABEL]}
  });
}

// isPrimary determines if its being sent from the primary email sender from tests
function getMessageQuery(isPrimary: boolean) {
  if(isPrimary) {
   return "from:support@gmail.com subject:test_filename"
  }
  else {
    return "subject:test_filename"
  }
}