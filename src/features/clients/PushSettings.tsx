import {useEffect,useState} from 'react'
import {pushApi} from './pushApi'
import {Bell} from 'lucide-react'
export function PushSettings(){
const supported='Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator&&!import.meta.env.DEV
const [active,set]=useState(false),[busy,wait]=useState(false),[notice,report]=useState('')
const admin=localStorage.getItem('basket.session')==='admin'
useEffect(()=>{
if(supported)void navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(s=>set(Boolean(s&&Notification.permission==='granted'&&localStorage.getItem('basket.push')))).catch(()=>report('Проверьте разрешения браузера.'))
},[supported])
return <section className="panel stack">
<div className="row spread wrap"><h3>Уведомления браузера</h3><span>{active?'Включены':'Выключены'}</span></div>
<small>{admin?'Новые заявки, статусы заказов и время звонков и визитов.':'Ваши заявки, статусы заказов и напоминание в 17:00 мск, если заказ на завтра ещё не оформлен.'}</small>
{supported?<div className="row wrap"><button type="button" className={active?'tint':'primary'} disabled={busy} onClick={async()=>{
wait(true);report('')
try{
if(!active&&await Notification.requestPermission()!=='granted')throw Error('Разрешите уведомления в настройках сайта в браузере.')
const reg=await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>setTimeout(()=>reject(Error('Обновите страницу и повторите попытку.')),10000))])
const current=await reg.pushManager.getSubscription()
if(active){
if(current){await pushApi('DELETE',{subscription:current});await current.unsubscribe()}
localStorage.removeItem('basket.push')
}else{
const {publicKey}=await pushApi('GET')
const subscription=current??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey})
await pushApi('POST',{subscription,test:true})
localStorage.setItem('basket.push',admin?'admin':'user')
report('Проверьте тестовое уведомление на этом устройстве.')
}
set(!active)
window.dispatchEvent(new Event('basket:push'))
}catch(error){report(error instanceof Error?error.message:'Не удалось включить уведомления')}
finally{wait(false)}
}}><Bell/>{busy?'Подождите…':active?'Отключить уведомления':'Включить уведомления'}</button></div>:<small>Откройте сайт в браузере с поддержкой Web Push. На iPhone добавьте сайт на экран «Домой» и откройте его оттуда.</small>}
{notice&&<p role="status">{notice}</p>}
</section>
}