import { useEffect, useState } from 'react';
import { Sun, Moon, Cloud, CloudSun, CloudRain, CloudLightning, CloudFog, Snowflake, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

type Weather = { temperature_2m: number; weather_code: number; is_day: number };
type Place = { nome: string; estado: string; codigo_ibge: string };
const states: Record<string,string> = { AC:'Acre', AL:'Alagoas', AP:'Amapá', AM:'Amazonas', BA:'Bahia', CE:'Ceará', DF:'Distrito Federal', ES:'Espírito Santo', GO:'Goiás', MA:'Maranhão', MT:'Mato Grosso', MS:'Mato Grosso do Sul', MG:'Minas Gerais', PA:'Pará', PB:'Paraíba', PR:'Paraná', PE:'Pernambuco', PI:'Piauí', RJ:'Rio de Janeiro', RN:'Rio Grande do Norte', RS:'Rio Grande do Sul', RO:'Rondônia', RR:'Roraima', SC:'Santa Catarina', SP:'São Paulo', SE:'Sergipe', TO:'Tocantins' };
const normalize = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function scene(w: Weather | null) {
  if (!w) return { label:'Clima indisponível', Icon:Cloud, sky:'#263e58', kind:'neutral' };
  const c=w.weather_code;
  if(c>=95) return {label:'Trovoadas',Icon:CloudLightning,sky:'#29384c',kind:'rain'};
  if(c>=71 && c<=77 || c===85 || c===86) return {label:'Neve',Icon:Snowflake,sky:'#526b80',kind:'cloud'};
  if(c>=51) return {label:'Chuva',Icon:CloudRain,sky:'#40576c',kind:'rain'};
  if(c===45 || c===48) return {label:'Neblina',Icon:CloudFog,sky:'#526779',kind:'cloud'};
  if(c===3) return {label:'Nublado',Icon:Cloud,sky:'#526779',kind:'cloud'};
  if(!w.is_day) return {label:c===0?'Noite limpa':'Parcialmente nublado',Icon:Moon,sky:'#152947',kind:'night'};
  return {label:c===0?'Ensolarado':'Parcialmente nublado',Icon:c===0?Sun:CloudSun,sky:'#17608d',kind:'sun'};
}
export function WeatherWelcome({ name, role, municipioId }: {name:string; role:string; municipioId?:string|null}) {
  const [now,setNow]=useState(new Date());
  const [place,setPlace]=useState<Place|null>(null);
  const [weather,setWeather]=useState<Weather|null>(null);
  const [loading,setLoading]=useState(false);
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{
    setPlace(null);setWeather(null);setLoading(Boolean(municipioId));
    if(!municipioId)return;
    const controller=new AbortController();
    let active=true;
    let timer:ReturnType<typeof setInterval>|undefined;
    const fetchJson=async(url:string)=>{const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw new Error('Weather unavailable');return response.json();};
    async function start(){
      try {
        const {data,error}=await supabase.from('municipios').select('nome, estado, codigo_ibge').eq('id',municipioId!).maybeSingle();
        if(error||!data||!active)return;
        setPlace(data);
        const geo=await fetchJson('https://geocoding-api.open-meteo.com/v1/search?count=100&language=pt&countryCode=BR&name='+encodeURIComponent(data.nome));
        const state=normalize(states[data.estado.toUpperCase()]||data.estado);
        const match=geo.results?.find((p:{name:string;admin1?:string;country_code:string;latitude:number;longitude:number})=>p.country_code==='BR'&&normalize(p.name)===normalize(data.nome)&&normalize(p.admin1||'')===state);
        if(!match||!active)return;
        const refresh=async()=>{try{
          const q=new URLSearchParams({latitude:String(match.latitude),longitude:String(match.longitude),current:'temperature_2m,weather_code,is_day',timezone:'auto'});
          const result=await fetchJson('https://api.open-meteo.com/v1/forecast?'+q);
          const w=result.current;
          if(active)setWeather(w&&Number.isFinite(w.temperature_2m)&&Number.isFinite(w.weather_code)?w:null);
        }catch{if(active)setWeather(null);}finally{if(active)setLoading(false);}};
        await refresh();if(active)timer=setInterval(refresh,15*60*1000);
      }catch{if(active)setWeather(null);}finally{if(active)setLoading(false);}
    }
    void start();
    return()=>{active=false;controller.abort();if(timer)clearInterval(timer);};
  },[municipioId]);
  const {label,Icon,sky,kind}=scene(weather);
  const h=now.getHours();
  return <section className="relative isolate overflow-hidden rounded-[4px] border border-white/10 text-white" style={{backgroundColor:sky}}>
    <svg aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-full w-full opacity-60" viewBox="0 0 1000 160" preserveAspectRatio="xMaxYMid slice">
      {kind==='sun'&&<><circle cx="860" cy="32" r="34" fill="#ffdc86"/><path d="M470 113 Q650 90 810 113 T1000 110 V160 H470Z" fill="#53b9c9"/><path d="M650 145 Q830 100 1000 130 V160 H650Z" fill="#ead4a3"/><path d="M740 122 Q850 108 960 120" stroke="#fff" strokeWidth="2" fill="none"/></>}
      {(kind==='cloud'||kind==='rain')&&<><g fill="#d2dce5" opacity=".45"><ellipse cx="820" cy="22" rx="95" ry="28"/><ellipse cx="950" cy="45" rx="110" ry="35"/><ellipse cx="650" cy="55" rx="85" ry="24"/></g>{kind==='rain'&&<g stroke="#b6d5ed" strokeWidth="2">{Array.from({length:32},(_,i)=><path key={i} d={`M${620+i*12} ${65+(i%4)*18} l-9 20`}/>)}</g>}</>}
      {kind==='night'&&<><circle cx="890" cy="36" r="25" fill="#e9e6ce"/><circle cx="901" cy="26" r="23" fill={sky}/>{Array.from({length:22},(_,i)=><circle key={i} cx={590+i*18} cy={12+(i*37)%125} r={i%3===0?2:1} fill="#fff"/>)}</>}
    </svg>
    <div className="relative flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between" style={{background:'linear-gradient(90deg, rgba(12,30,48,.55), rgba(12,30,48,.22))'}}>
      <div><p className="text-[11px] font-medium uppercase tracking-wider text-white/80">Painel de gestão</p><h1 className="mt-1 text-xl font-semibold">{h<12?'Bom dia':h<18?'Boa tarde':'Boa noite'}, {name}</h1><p className="mt-1 text-sm capitalize text-white/90">{now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p><p className="mt-2 text-xs capitalize text-white/80">{role}</p></div>
      <div className="flex items-center gap-3 border-t border-white/25 pt-3 sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0">
        <Icon className="h-11 w-11 shrink-0" aria-hidden="true"/>
        <div><p className="text-2xl font-semibold tabular-nums">{weather?Math.round(weather.temperature_2m)+'°C':'—'}</p><p className="text-sm">{loading?'Consultando clima…':municipioId?label:'Município não vinculado'}</p>{place&&<p className="flex items-center gap-1 text-xs text-white/90"><MapPin className="h-3 w-3"/>{place.nome} - {place.estado}</p>}{weather&&<a className="block text-right text-[9px] leading-tight text-white/60 hover:text-white focus-visible:text-white underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>}</div>
      </div>
    </div>
  </section>;
}
