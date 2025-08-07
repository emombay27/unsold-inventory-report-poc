import * as fs from 'fs'
import * as util from 'util'
import { OAuth2Client } from 'google-auth-library'
import { google } from 'googleapis'
import * as readline from  'readline'

const TOKEN_PATH = process.env.GMAIL_API_TOKEN_PATH+""
const CREDENTIAL_PATH = process.env.GMAIL_API_CREDENTIALS_PATH+""

//converts fs function results into Promises instead of doing callbacks
const readFile = util.promisify(fs.readFile)
const writeFile = util.promisify(fs.writeFile)

export async function authorize(scope: string[]): Promise<OAuth2Client> {
    let credentials: string = await readFile(CREDENTIAL_PATH, "utf8")
    return await callGoogleAuth(scope, JSON.parse(credentials))
}

/**
 * Create an OAuth2 client with the given credentials, and then execute the
 * given callback function.
 * 
 * @param {string[]} scope The scope for the gmail API
 * @param {Object} credentials The authorization client credentials.
 */
async function callGoogleAuth(scope: string[], credentials: { installed: { client_secret: any; client_id: any; redirect_uris: any; }; }): Promise<OAuth2Client> {
    const {client_secret, client_id, redirect_uris} = credentials.installed;
    const oAuth2Client: OAuth2Client = new google.auth.OAuth2(
        client_id, client_secret, redirect_uris[0]);
  
    let token: string | null
    try {
      token = await readFile(TOKEN_PATH, "utf8")
    } catch(err) {
      token = await getNewToken(scope, oAuth2Client)
    }
  
    if(token) {
      oAuth2Client.setCredentials(JSON.parse(token));
    }
  
    return oAuth2Client
  }

  /**
 * Get and store new token after prompting for user authorization, and then
 * execute the given callback with the authorized OAuth2 client.
 * 
 * @param {string[]} scope The scope for the gmail API
 * @param {google.auth.OAuth2} oAuth2Client The OAuth2 client to get token for.
 */
function getNewToken(scope: string[], oAuth2Client: OAuth2Client): string | null {
    const authUrl = oAuth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scope,
    });
    console.log('Authorize this app by visiting this url:', authUrl);
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    }); 
    rl.question('Enter the code from that page here: ', (code: any) => {
      rl.close();
      oAuth2Client.getToken(code, async (err, token) => {
        if (err) return console.error('Error retrieving access token', err);
        if(token) {
          // Store the token to disk for later program executions
          try {
            await writeFile(TOKEN_PATH, JSON.stringify(token))
            console.log('Token stored to', TOKEN_PATH); 
          } catch(err) {
            if (err) return console.error(err);
          }
  
          return token
        }
      });
    });
    
    return null
  }