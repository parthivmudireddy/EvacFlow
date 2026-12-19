module Main where
import Data.List (sortOn, nub, intercalate)
import qualified Data.Map.Strict as M
import qualified Data.Set as S
import System.Environment (getArgs)
import Text.Read (readMaybe)
import Control.Monad (unless)

type Pos = (Int,Int)
data Strategy = Nearest | Congestion | Hazard deriving (Read,Show,Eq)
-- Top-left cell and size. The renderer receives exactly these footprints.
data Fixture = Fixture String Pos Pos deriving (Eq,Show)
footprint :: Fixture -> [Pos]
footprint (Fixture _ (x,y) (w,h)) = [(i,j) | i <- [x..x+w-1], j <- [y..y+h-1]]

office :: [Fixture]
office = [Fixture "desk" (x,y) (3,2) | x <- [2,19], y <- [2,5,9,12]]
      ++ [Fixture "meeting" (10,2) (4,3), Fixture "lounge" (10,10) (4,3)]
      ++ [Fixture "plant" p (1,1) | p <- [(1,1),(6,1),(8,1),(15,1),(22,1),(1,14),(6,14),(15,14),(22,14),(15,9),(8,9)]]
      ++ [Fixture "storage" (10,14) (4,1)]

data World = World { furniture :: [Fixture], walls :: S.Set Pos, exits :: [Pos], blocked :: S.Set Pos, hazards :: S.Set Pos } deriving (Eq,Show)
data Person = Person { ident :: Int, pos :: Pos, finished :: Maybe Int } deriving (Eq,Show)
data Decision = Start | Unreachable | Waiting | Contested Pos | Moved Pos | Escaped Pos deriving (Eq,Show)
data State = State { world :: World, people :: [Person], tick :: Int, strategy :: Strategy, conflicts :: Int, peak :: Int, decisions :: M.Map Int Decision } deriving (Eq,Show)
width,height :: Int
width=24
height=16
neighbors :: Pos -> [Pos]
neighbors (x,y)=[(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
valid :: World -> Pos -> Bool
valid w p@(x,y)=x>=0 && y>=0 && x<width && y<height && S.notMember p (walls w) && S.notMember p (blocked w)
active :: State -> [Person]
active=filter ((==Nothing).finished).people
initial :: Int -> Int -> State
initial scenario count=State w (zipWith (\i p -> Person i p Nothing) [1..] (take count starts)) 0 Nearest 0 0 M.empty where
  es=[(0,7),(23,3),(23,12)]
  fixtures = if scenario==5 then office else []
  ws=S.fromList ([(x,y)|x<-[0..23],y<-[0..15],x==0||x==23||y==0||y==15, (x,y) `notElem` es] ++ partitions ++ concatMap footprint fixtures)
  partitions=case scenario of
    1 -> [(x,y)|x<-[8,16],y<-[1..14],y `notElem` [3,7,12]]
    2 -> [(x,y)|x<-[8,16],y<-[1..14],y `notElem` [3,7,12]] ++ [(x,5)|x<-[9..15],x/=12]
    5 -> [(x,y) | x <- [7,16], y <- [1..14], y `notElem` [3,7,8,12]]
      ++ [(x,y) | y <- [6,9], x <- [8..15], x `notElem` [9,13,14]]
    4 -> [(x,y)|x<-[6,17],y<-[1..14],y `notElem` [3,7,12]] ++ [(x,y)|y<-[5,10],x<-[7..16],x `notElem` [10,14]]
    _ -> [(x,y)|x<-[8,16],y<-[1..14],y `notElem` [3,7,12]]
  w=World fixtures ws es (if scenario==2 then S.singleton (0,7) else if scenario==3 then S.fromList es else S.empty) (if scenario==2 then S.fromList [(x,y)|x<-[4..6],y<-[6..8]] else S.empty)
  starts=sortOn (\(x,y)->if scenario==1 then (x,abs(y-7),y) else ((x*37+y*71) `mod` 337,x,y)) [(x,y)|x<-[1..22],y<-[1..14],valid w (x,y),S.notMember (x,y) (hazards w)]
-- Reverse multi-source Dijkstra; edge cost is the cost of entering the next cell.
distances :: State -> M.Map Pos Int
distances s=go (S.fromList [(0,e)|e<-exits w,valid w e]) M.empty where
 w=world s
 occ=S.fromList (map pos (active s))
 cost p = 1 + case strategy s of
   Congestion | S.member p occ -> 5
   Hazard | S.member p (hazards w) -> 30
   _ -> 0
 go q done=case S.minView q of
  Nothing->done
  Just ((d,p),rest) | M.member p done -> go rest done
                    | otherwise -> go (foldr S.insert rest [(d+cost p,n)|n<-neighbors p,valid w n,M.notMember n done]) (M.insert p d done)
nextState :: State -> State
nextState s = s
 { people = map move (people s)
 , tick = tick s + 1
 , conflicts = conflicts s + denied
 , peak = max (peak s) density
 , decisions = M.fromList [(ident p, reason p) | p <- ps]
 } where
 w = world s
 ds = distances s
 ps = active s
 occupied = S.fromList (map pos ps)
 distance n = M.findWithDefault maxBound n ds

 -- Everyone sees the same occupancy snapshot, even if a neighbour is moving.
 proposal p = case sortOn distance candidates of
   n:_ -> Just n
   [] -> Nothing
   where candidates = [n | n <- neighbors (pos p), valid w n,
                           S.notMember n occupied, distance n < distance (pos p)]
 -- Record the incoming transition. At a fork the new policy applies to the next move.
 reason p=case M.lookup (ident p) accepted of
  Just n | n `elem` exits w -> Escaped n
         | otherwise -> Moved n
  Nothing | M.notMember (pos p) ds -> Unreachable
          | Just n <- proposal p -> Contested n
          | otherwise -> Waiting

 -- Rotate priority by tick. Only losing a contested destination counts.
 ordered = sortOn (\p -> (ident p + tick s) `mod` max 1 (length (people s))) ps
 (accepted,_,denied) = foldl resolve (M.empty,S.empty,0) ordered
 resolve acc@(a,used,c) p = case proposal p of
   Nothing -> acc
   Just n | S.member n used -> (a,used,c+1)
          | otherwise -> (M.insert (ident p) n a,S.insert n used,c)

 move p = case M.lookup (ident p) accepted of
   Nothing -> p
   Just n -> p {pos=n, finished=if n `elem` exits w then Just (tick s+1) else Nothing}
 density = maximum (0 : map (localDensity s . pos) ps)

branch :: State -> Strategy -> Int -> State
branch s st mask=s {strategy=st,world=w {blocked=S.fromList [e|(i,e)<-zip [0..] (exits w),mask `div` (2^i) `mod` 2==1]}} where w=world s
history :: Int -> State -> [State]
history n = take (n+1) . iterate nextState
arr :: [String] -> String
arr xs="["++intercalate "," xs++"]"
point :: Pos -> String
point (x,y)=arr [show x,show y]
obj :: [(String,String)] -> String
obj xs="{"++intercalate "," [show k++":"++v|(k,v)<-xs]++"}"
localDensity :: State -> Pos -> Int
localDensity s (x,y)=length [p|p<-active s,abs(fst(pos p)-x)<=1,abs(snd(pos p)-y)<=1]
-- Keep retired IDs available for inspection after an exit closes.
personJSON :: State -> Person -> String
personJSON s p = obj
 [ ("id",show (ident p)), ("pos",point (pos p))
 , ("exitTick",maybe "null" show (finished p))
 , ("decision",show (maybe incoming (const (show (Escaped (pos p)))) (finished p))) ]
 where incoming = show (M.findWithDefault Start (ident p) (decisions s))

frame :: State -> String
frame s = obj
 [ ("density",arr [obj [("pos",point p),("count",show n)] |
      x<-[0..width-1], y<-[0..height-1], let p=(x,y), valid w p, let n=localDensity s p,n>0])
 , ("tick",show (tick s)), ("strategy",show (show (strategy s)))
 , ("fixtures",arr [obj [("kind",show kind),("pos",point p),("size",point size)]
                    | Fixture kind p size <- furniture w])
 , ("walls",pts (S.toList (walls w))), ("exits",pts (exits w))
 , ("blocked",pts (S.toList (blocked w))), ("hazards",pts (S.toList (hazards w)))
 , ("people",arr (map (personJSON s) ps))
 , ("retired",arr (map (personJSON s) retired))
 , ("evacuated",show (length done)), ("remaining",show (length ps))
 , ("percent",if null (people s) then "null" else show (100 * ratio (length done) (length (people s))))
 , ("completion",if null ps && not (null done) then show (maximum done) else "null")
 , ("unreachable",show (length [p|p<-ps,M.notMember (pos p) ds]))
 , ("conflicts",show (conflicts s))
 , ("peak",show (maximum (peak s : map (localDensity s . pos) ps)))
 , ("average",if null done then "null" else show (ratio (sum done) (length done)))
 , ("utilization",arr [show (length [p|p<-retired,pos p==e])|e<-exits w]) ]
 where
  w=world s
  ps=active s
  ds=distances s
  retired=filter ((/=Nothing).finished) (people s)
  done=[t|p<-retired, Just t<-[finished p]]
  pts=arr.map point
  ratio a b=fromIntegral a/fromIntegral b :: Double

-- Reuse the original prefix and change only policy at the boundary.
forkHistory :: Int -> Strategy -> Int -> [State] -> [State]
forkHistory k policy mask baseline =
 take k baseline ++ history (length baseline-k-1) (branch (baseline!!k) policy mask)

run :: [String] -> Either String [State]
run [a,b,c,d,e,f,g,h]=case (readMaybe a,readMaybe b,readMaybe c,readMaybe d,readMaybe e,readMaybe f,readMaybe g,readMaybe h) of
 (Just sc,Just n,Just st,Just steps,Just fork,Just alt,Just mask,Just originalMask) | sc>=0 && sc<=5 && n>=0 && n<=150 && steps>=0 && steps<=180 && fork>=0 && fork<=steps && mask>=0 && mask<=7 && originalMask>=0 && originalMask<=7 -> let base=history steps (branch (initial sc n) st originalMask) in Right (forkHistory fork alt mask base)
 _->Left "Invalid parameters"
run _=Left "Expected scenario count strategy steps fork alternative mask originalMask"
check :: IO ()
check=do
 let states=concat [history 80 ((initial sc n){strategy=st})|sc<-[0..5],n<-[0,20,60],st<-[Nearest,Congestion,Hazard]]
 let invariant s=let ps=active s; pp=map pos ps in length pp==length(nub pp)&&all (valid(world s)) pp&&all (\p->maybe True (<=tick s) (finished p)) (people s)
 unless (all invariant states) (error "Invariant failure")
 let a=initial 0 30; h=history 20 a; b=branch (h!!5) Hazard 1
 unless (h==history 20 a && tick b==5 && strategy(h!!5)==Nearest && all ((==30).length.people) h && null [p|p<-people(last(history 20(initial 3 20))),finished p/=Nothing]) (error "History/accounting failure")
 let legal p q = ident p==ident q && case finished p of
       Just _ -> p==q
       Nothing -> pos q==pos p || pos q `elem` neighbors (pos p)
 let transition x y = tick y==tick x+1 && length (people x)==length (people y)
       && and (zipWith legal (people x) (people y))
       && all (valid (world x).pos) (people y)
 let series=[history 120 ((initial sc 100){strategy=st})|sc<-[0..5],st<-[Nearest,Congestion,Hazard]]
 unless (all (\xs->and (zipWith transition xs (tail xs))) series) (error "Illegal movement")
 let alt=forkHistory 5 Congestion 7 h
 unless (take 5 h==take 5 alt && people (alt!!5)==people (h!!5)
         && all ((==people (h!!5)).people) (drop 5 alt)
         && length alt==length h && last h/=last alt) (error "Fork failure")
 putStrLn "Invariant and history checks passed"
main :: IO ()
main=do
 args<-getArgs
 if args==["test"] then check else case run args of {Left err->ioError(userError err);Right hs->putStrLn(arr(map frame hs))}
