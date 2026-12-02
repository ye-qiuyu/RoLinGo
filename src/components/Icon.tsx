const paths = {
  camera: 'M8 6l2-3h4l2 3h5v14H3V6h5zM16 13a4 4 0 11-8 0 4 4 0 018 0z',
  image: 'M3 3h18v18H3V3zM3 16l5-5 5 5 3-3 5 5M16 7h.01',
  play: 'M8 4l12 8-12 8V4z',
  stop: 'M6 6h12v12H6V6z',
  back: 'M15 5l-7 7 7 7M8 12h13',
  speaker: 'M11 4L5 9H2v6h3l6 5V4zM15 8a6 6 0 010 8M18 4a11 11 0 010 16',
  refresh: 'M20 7v5h-5M4 17v-5h5M6.1 6a8 8 0 0113.4 3M4.5 15a8 8 0 0013.4 3',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z',
  share: 'M12 15V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2',
  mic: 'M9 5a3 3 0 016 0v7a3 3 0 01-6 0V5zM5 10v2a7 7 0 0014 0v-2M12 19v3m-4 0h8',
  plus: 'M12 5v14M5 12h14',
  cards: 'M5 7h14v14H5V7zM8 3h8M9 12h6m-6 4h4',
  person: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 21v-2a8 8 0 0116 0v2',
};
export default function Icon({name}: {name: keyof typeof paths}) {
  return <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
