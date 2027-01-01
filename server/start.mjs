import { createApi } from './api.mjs'
const port=Number(process.env.RO_API_PORT || 8787)
const host='127.0.0.1'
const {server}=createApi({password:process.env.RO_API_PASSWORD})
server.listen(port,host,()=>console.log('RO v2 bench API: http://'+host+':'+port+' (no GPIO)'))
