import { diffText } from '../features/compare/diff'

self.onmessage = ({data}:MessageEvent<{left:string;right:string;ignore:boolean}>)=>{
  self.postMessage(diffText(data.left,data.right,data.ignore))
}
