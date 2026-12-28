import { Croissant, Utensils } from "lucide-react";

export function MenuArt({ name, category }: { name: string; category: string }) {
  if (/pastry|roti|bread|croissant|cake/i.test(name + category)) return <Croissant size={36} strokeWidth={1.3} />;
  if (/food|makanan|snack/i.test(category)) return <Utensils size={32} strokeWidth={1.3} />;
  const fill = /ube/i.test(name) ? "#a78bb7" : /match|avocado/i.test(name) ? "#92a777" :
    /lychee|tea|lemon/i.test(name) ? "#e9a343" : /choco|americano|espresso/i.test(name) ? "#75462e" : "#c88856";
  const tall = /ice|aren|latte|tea|lemon|caramel|ube|match|avocado|choco/i.test(name);
  return (
    <svg viewBox="0 0 60 54" width="54" height="49" aria-hidden="true" fill="none" stroke="#583e2d"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="30" cy="48" rx="23" ry="3" fill="#9b755d" opacity=".19" stroke="none"/>
      {tall ? <>
        <path d="M15 10L19 45Q30 51 41 45L45 10Z" fill="#f9edda" />
        <path d="M17 15L20 37Q30 33 40 39L43 15Z" fill={fill} stroke="none" />
        <ellipse cx="30" cy="11" rx="15" ry="4" fill={fill}/>
        <path d="M34 11L39 3H47M22 20L23 32" />
        <path d="M21 9L25 5L29 9L26 13ZM30 18H36V24H30Z" stroke="#fff3dd" fill="#fff4" />
      </> : <>
        <ellipse cx="28" cy="43" rx="23" ry="5" fill="#fff2dd"/>
        <path d="M43 23C60 16 58 37 41 36L42 32C54 32 55 21 44 27Z" fill="#fff2dd"/>
        <path d="M9 20Q9 45 28 44Q46 45 46 20Z" fill="#fff2dd"/>
        <ellipse cx="27.5" cy="20" rx="18.5" ry="6" fill={fill}/>
        <path d="M20 11Q16 8 20 5M28 10C25 7 31 5 27 2M36 11Q34 8 37 5M16 30Q17 35 22 37"/>
        <path d="M19 20Q24 17 32 18" stroke="#fff2dd" />
      </>}
    </svg>
  );
}
