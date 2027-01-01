import { normalize } from '../../src/v2/data/normalize';
import { raw } from './answers';

export * from './answers';
export const catalog = () => normalize(raw());
