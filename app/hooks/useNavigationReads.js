'use client';
import {useLayoutEffect} from 'react';
import {cancelScreenReads} from '../../lib/api-client.mjs';

// Layout cleanup happens before newly mounted screens start their passive
// data effects, so a menu change cannot cancel its destination's requests.
export default function useNavigationReads(screen){
 useLayoutEffect(()=>()=>cancelScreenReads(),[screen]);
}
