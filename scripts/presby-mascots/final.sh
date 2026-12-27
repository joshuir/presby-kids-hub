cd /home/claude/crew
r(){ python3 run.py $1 $2 1000 1250 16 final/$1 2>&1 | grep --line-buffered -E "build|ERR|Error" >> final/log.txt; }
r bear side,back,thinking,sit,wave
r lion thinking,surprised,walk,run,dance,jump,sit,wave
for n in fish crocodile lamb bee whale giraffe crow kangaroo squirrel butterfly; do r $n front,side,back,happy,excited,thinking,surprised,walk,run,dance,jump,sit,wave; done
echo ALLDONE >> final/log.txt
