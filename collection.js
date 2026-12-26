// One memory counts once, regardless of how many photographs it contains.
export const collection = [
 ['Wild rose',0],['Daisy',0],['Brass clip',0],['Ribbon',0],
 ['Fern',0],['Heart',0],['Gingham tape',0],['Star',0],
 ['Sealed letter',1],['Cherries',3],['Honey moon',5],['Blue butterfly',8],
 ['Tulip',12],['Strawberry',16],['Teacup',20],['Forget-me-nots',25]
]
export const unlocked = count => collection.filter(([,minimum])=>count>=minimum).length
