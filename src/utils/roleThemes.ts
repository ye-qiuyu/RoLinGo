import type { CSSProperties } from 'react';
import type { Role } from '../types';
export const roleThemes: Record<Role, { main:string; light:string; dark:string }> = {
  Robot: {main:'#86C7EE',light:'#E0F1FB',dark:'#35688F'},
  RealPerson: {main:'#FFB36B',light:'#FFF0DA',dark:'#925324'},
  ProProfessor: {main:'#BAA1E8',light:'#EFE7FA',dark:'#65508F'},
  Poet: {main:'#A0D49E',light:'#E6F3DF',dark:'#386D58'},
  FunnyBone: {main:'#F4A2BD',light:'#FCE6EE',dark:'#91445D'},
};
export function themeStyle(role:Role):CSSProperties {
  const theme=roleThemes[role];
  return {'--role-main':theme.main,'--role-light':theme.light,'--role-dark':theme.dark} as CSSProperties;
}
