import { db } from "@/lib/supabase";

function escapeIcs(value:string) {
  return value.replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
}
function datePart(date:string) { return date.replace(/-/g,""); }
function timePart(time:string) { return time.slice(0,8).replace(/:/g,""); }

export async function GET(){
  const supabase=await db();
  const {data,error}=await supabase.from("events")
    .select("id,name,description,start_date,end_date,start_time,end_time,location,status")
    .is("archived_at",null).neq("status","Cancelado").order("start_date").limit(1000);
  if(error) return new Response("No se pudo exportar el calendario.",{status:500});
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//PNSD Media Hub//Calendario//ES","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:PNSD Media Hub"];
  for(const event of data??[]){
    if(!event.start_date) continue;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.id}@pnsd-media-hub`);
    lines.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"")}`);
    if(event.start_time) lines.push(`DTSTART;TZID=America/Panama:${datePart(event.start_date)}T${timePart(event.start_time)}`);
    else lines.push(`DTSTART;VALUE=DATE:${datePart(event.start_date)}`);
    if(event.end_date) {
      if(event.end_time) lines.push(`DTEND;TZID=America/Panama:${datePart(event.end_date)}T${timePart(event.end_time)}`);
      else lines.push(`DTEND;VALUE=DATE:${datePart(event.end_date)}`);
    }
    lines.push(`SUMMARY:${escapeIcs(event.name)}`);
    if(event.description) lines.push(`DESCRIPTION:${escapeIcs(event.description)}`);
    if(event.location) lines.push(`LOCATION:${escapeIcs(event.location)}`);
    lines.push(`STATUS:${event.status==="Cancelado"?"CANCELLED":"CONFIRMED"}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n"),{
    headers:{
      "Content-Type":"text/calendar; charset=utf-8",
      "Content-Disposition":'attachment; filename="pnsd-media-hub.ics"',
      "Cache-Control":"private, no-store"
    }
  });
}