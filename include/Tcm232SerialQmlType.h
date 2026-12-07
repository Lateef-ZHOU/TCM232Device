#pragma once
#include <QtQml/qqml.h>
#include <QtQml/qqmlregistration.h>
#include "Tcm232Device.h"

QML_DECLARE_TYPEINFO(Tcm232::Tcm232Device, QML_HAS_ATTACHED_PROPERTIES)
struct Tcm232BackendQml
{
    Q_GADGET
    QML_FOREIGN(Tcm232::Tcm232Device)
    QML_NAMED_ELEMENT(Tcm232Device)
    QML_ATTACHED(Tcm232::Tcm232Device)
    QML_UNCREATABLE("由温控页面持有")
};
