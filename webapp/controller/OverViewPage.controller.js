sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/Fragment",
  ],
  function (Controller, JSONModel, MessageToast, MessageBox, Filter, FilterOperator, Fragment) {
    "use strict";

    return Controller.extend("qudgmaterialmassupload.controller.OverViewPage", {
      onInit: function () {
        //Navigating from the list item press
        this.getOwnerComponent().getRouter().getRoute("OverViewPage").attachPatternMatched(this._onRouteMatched, this);
        this.oWizard = this.getView().byId("idCreateMaterialWizard");
        this._rebindDebounceTimer = null;
        this.REBIND_DEBOUNCE_TIME = 800;

      },

      onNavChange: function (oEvent) {
        let oFirstStep = "idMaterialType";
        let oMiddleStep = "idUpDoExcel"
        const oStep = oEvent.getParameter("step");
        const sFullId = oStep.getId();
        const sLocalToComp = this.getOwnerComponent().getLocalId(sFullId); // "OverViewPage--idMaterialType"
        const oCurrentStep = sLocalToComp.split("--").pop();
        let oLastStep = this.getView().byId("idOverview");
        if (oFirstStep === oCurrentStep) {
          this.oWizard.setCurrentStep(oOverviewStep);
          oWizard.goToStep(oLastStep);
        }
        if (oMiddleStep === oCurrentStep) {
          this._getMaterialTypes();
        }
        if (this.thirdWizardOnly === true) {
          var oOverviewStep = this.byId("idOverview");
          this.oWizard.setCurrentStep(oOverviewStep);
          oWizard.goToStep(oOverviewStep);
        }
      },
      _onBeforeRouteMatch: function () {
        this.getView().byId("idRequest").setText('');
        const oWizard = this.oWizard;
        oWizard.discardProgress(oWizard.getSteps()[0]); // Reset to the first step
        oWizard.setCurrentStep(oWizard.getSteps()[0]); // Ensure the wizard starts from the first step

        // Clear MultiComboBox selections
        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        this.oMultiComboBox.setSelectedKeys([]);
        this.oMultiComboBox.setEditable(true);

        this.getOwnerComponent().getModel("MaterialType").setData([]);

        this.reqid = '';
        // Rebind only if controls are initialized
        // if (this.SmartErrorTable.isInitialised()) {
        //   this.SmartErrorTable.rebindTable();
        // } else {
        //   this.SmartErrorTable.attachInitialized(() => {
        //     this.SmartErrorTable.rebindTable();
        //   }, this);
        // }

        // if (this.SmartErrorChart.isInitialised()) {
        //   this.SmartErrorChart.rebindChart();
        // } else {
        //   this.SmartErrorChart.attachInitialized(() => {
        //     this.SmartErrorChart.rebindChart();
        //   }, this);
        // }


        // Reset any other UI elements (e.g., FileUploader, ProgressIndicator, etc.)
        const oTable = this.getView().byId("idMtype_table");
        if (oTable) {
          oTable.getItems().forEach(function (oItem) {
            const oFileUploader = oItem.getCells().find(cell => cell instanceof sap.ui.unified.FileUploader);
            if (oFileUploader) {
              oFileUploader.setValue("");
              oFileUploader.setValueState("None");
            }
          });
        }
      },

      _onRouteMatched: function (oEvent) {
        var sReqid = oEvent.getParameter("arguments").Reqid;
        var reqStatus = oEvent.getParameter("arguments").req_status;
        this.reqid = sReqid;
        this.RequestStatus = reqStatus;
        switch (this.RequestStatus) {
          case "In Process":
            this.getView().byId("statusButton").setProperty("visible", true);
            this.getView().byId("logsButton").setProperty("visible", true);
            this.getView().byId("onErrorButton").setProperty("visible", false);
            this.getView().byId("proceedButton").setProperty("visible", false);
            break;

          case "Completed":
            this.getView().byId("onEdit").setProperty("visible", false);
            this.getView().byId("onErrorButton").setProperty("visible", false);
            this.getView().byId("onDuplicateButton").setProperty("visible", false);
            this.getView().byId("statusButton").setProperty("visible", false);
            this.getView().byId("logsButton").setProperty("visible", false);
            this.getView().byId("proceedButton").setProperty("visible", false);
            break;

          case "Process not Started":
            this.getView().byId("onEdit").setProperty("visible", true);
            this.getView().byId("onErrorButton").setProperty("visible", true);
            this.getView().byId("onDuplicateButton").setProperty("visible", true);
            this.getView().byId("statusButton").setProperty("visible", false);
            this.getView().byId("logsButton").setProperty("visible", false);

            break;

          case "Withdrawn":
            this.getView().byId("statusButton").setProperty("visible", false);
            this.getView().byId("logsButton").setProperty("visible", false);
            this.getView().byId("proceedButton").setProperty("visible", false);
            this.getView().byId("onEdit").setProperty("visible", false);
            this.getView().byId("onErrorButton").setProperty("visible", false);
            this.getView().byId("onDuplicateButton").setProperty("visible", false);
            break;
        }
        let oModel = this.getView().getModel();
        oModel.read("/ZP_QU_DG_MARA_MASSREQ", {
          filters: [new sap.ui.model.Filter("Reqid", "EQ", this.reqid)],
          success: function (res) {
            debugger;
            this.Daftdata = this.findDuplicatesBySNoAndMatnr(res.results)
            this.getView().byId("smartErrorTable").rebindTable();
          }.bind(this),
          error: function (err) {
            console.error(err);
          }.bind(this)
        });
        this.getView().byId("idRequest").setText(`Request Id : ${this.reqid}`);

        // Set wizard to Overview step
        if (this.oWizard) {
          var oOverviewStep = this.byId("idOverview");
          if (oOverviewStep) {
            this.oWizard.setCurrentStep(oOverviewStep);
          }
        }

        // this.byId("smartErrorTable").rebindTable();
        // this.byId("smartErrorChart").rebindChart();
        var allowedStatuses = ["In Process", "Completed", "Withdrawn"];
        if (allowedStatuses.includes(this.RequestStatus)) {
          this.thirdWizardOnly = true;
        } else {
          this.thirdWizardOnly = false;
        };

        this._ReadErrorData();


      },
      findDuplicatesBySNoAndMatnr: function (arr) {
        // debugger;
        if (!Array.isArray(arr)) {
          console.error("Input is not an array");
          return [];
        }

        const keyCount = {}; // Track occurrence count of each key
        const duplicateKeys = []; // Store keys that have duplicates

        arr.forEach((item) => {
          const key = `${item.Matnr}`;
          keyCount[key] = (keyCount[key] || 0) + 1;

          // If count reaches 2, it's a duplicate (add only once)
          if (keyCount[key] === 2) {
            duplicateKeys.push(key);
          }
        });

        return duplicateKeys;
      },

      _ReadErrorData: function () {
        const graphStats = {
          visible: false,
          totalCount: 0,
          errorCount: 0,
          noErrorCount: 0,
          overFlowBar: false,
          proceed: false,
          proceedWithoutError: false,
          cancel: false,
        };

        const graphStatsModel = new sap.ui.model.json.JSONModel(graphStats);
        this.getView().setModel(graphStatsModel, "graphStatsModel");

        if (this.reqid) {
          let oModel = this.getOwnerComponent().getModel();
          oModel.read("/ZI_QU_DG_Mara_Errorcount", {
            filters: [new sap.ui.model.Filter("Reqid", "EQ", this.reqid)],
            success: function (res) {
              this.totalcountError = +res?.results[0]?.Errors + +res?.results[0]?.Without_Errors;
              this.totalerrorCount = res?.results[0]?.Errors;
              this.totalnoErrorCount = res?.results[0]?.Without_Errors;

              const error = res?.results[0]?.Errors > 0;
              this.getView().getModel("graphStatsModel").setData({
                visible: true,
                totalCount: +res?.results[0]?.Errors + +res?.results[0]?.Without_Errors,
                errorCount: res?.results[0]?.Errors,
                noErrorCount: res?.results[0]?.Without_Errors,
                overFlowBar: true,
                proceed: !error,
                proceedWithoutError: error,
                cancel: true,
              });
              if (this.RequestStatus === "Completed") {
                this.getView().byId("proceedButton").setProperty("visible", false);
              }
            }.bind(this),
            error: function (err) {
              console.error(err);
            },
          });

          const oSmartChart = this.byId("smartErrorChart");
          oSmartChart.attachInitialized(() => {
            oSmartChart.getChartAsync().then((chart) => {
              const oVizProperties = {
                plotArea: {
                  dataLabel: {
                    visible: true,
                  },
                  colorPalette: ["#f53131", "#30914c"],
                },
              };
              chart.setVizProperties(oVizProperties);
              chart.attachSelectData(this.onSelectChart, this);
              chart.attachDeselectData(this.onDeselectChart, this);
            });
          });

          // Rebind table and chart
          this.byId("smartErrorTable").rebindTable();
          this.byId("smartErrorChart").rebindChart();
        }
      },

      onChangeMaterialType: function () {
        this.getView().getModel("buttonModel")?.setData({
          editButton: false,
          clearButton: true,
          submitButton: true,
          docSubmitButton: true,
        });
      },

      formatMaterialType: function (materialType) {
        var materialTypeText = this.getView().getModel().getProperty("/I_MaterialType('" + materialType + "')/MaterialType_Text");
        return materialType + " (" + materialTypeText + ")";
      },

      onLiveChange: function (oEvent) {
        this.sSearchTerm = oEvent.getSource().getValue();
        this.byId("smartErrorTable").rebindTable();
      },
      _getMaterialTypes: function () {
        let oModel = this.getView().getModel();
        let materials = [];
        oModel.callFunction("/checkMtart", {
          method: "POST",
          urlParameters: {
            Reqid: this.reqid
          },
          success: (oData) => {
            const rows = Array.isArray(oData) ? oData : (oData.results || []);
            // collect Mtart values (dedupe optional)
            materials = rows
              .map(r => r?.Mtart)
              .filter(Boolean);

            console.log("materialTypes:", materials);
            this.onPressSubmit(materials);
            resolve(materials);
          },
          error: function (oErr) {
            console.error(oErr);
            reject(oErr);
          }
        });

      },

      onPressSubmit: function (materials) {
        const oWizard = this.oWizard;
        const oCurrentStep = this.getView().byId("idMaterialType");
        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        const materialTypes = materials; // adding material types

        // if (materialTypes.length === 0) {
        //   oCurrentStep.setValidated(false);
        //   //  oWizard.previousStep();
        //   MessageToast.show("Please select a Material Type to proceed.");
        //   return;
        // }

        // oCurrentStep.setValidated(true);
        //GET TEMPLATE FOR DOWNLOAD
        oWizard.setBusy(true)
        let oModel = this.getOwnerComponent().getModel("ZQU_DG_MAT_MASS_UPLOAD_SRV");
        let aPromises = [];
        let aMaterialTypes = [];
        materialTypes.forEach((sMaterial) => {
          let oPromise = new Promise((resolve, reject) => {
            oModel.callFunction("/Get_related_tables", {
              method: "POST",
              urlParameters: {
                MTART: sMaterial
              },
              success: function (oData) {
                aMaterialTypes.push({ mType: sMaterial, template: JSON.parse(oData.final_data) })
                resolve();
              },
              error: function (oErr) {
                console.error(oErr);
                reject(oErr);
              }
            });
          });

          aPromises.push(oPromise);
        });

        // Wait for all attachment fetches to complete
        let that = this
        Promise.all(aPromises)
          .then(() => {
            // debugger;
            oWizard.setBusy(false)
            that.getOwnerComponent().getModel("MaterialType").setData(aMaterialTypes);
            that.oMultiComboBox.setEditable(false);

            that.getView().getModel("buttonModel")?.setData({
              editButton: true,
              clearButton: true,
              submitButton: false,
              docSubmitButton: true,
            });

            // that.oProgressIndicator.setPercentValue(33);
            // that.oProgressIndicator.setDisplayValue(`${33}%`);
            //oWizard.nextStep();
          })
          .catch((oErr) => {
            oWizard.setBusy(false)
            console.error("Error fetching attachments:", oErr);
          })
          .finally(() => {

          });
      },
      onPressEdit: function () {
        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        this.oMultiComboBox.setEditable(true);

        const currentKeys = this.oMultiComboBox.getSelectedKeys();
        this.oMultiComboBox.setSelectedKeys(currentKeys);

        const oCurrentStep = this.getView().byId("idMaterialType");
        oCurrentStep.setValidated(false);

        this.getView().getModel("buttonModel")?.setData({
          editButton: false,
          submitButton: true,
          docSubmitButton: true,
        });

        MessageToast.show("You can now modify your Material Type selection");
      },
      onClickDownloadTemplate: function (oEvent) {
        let sMaterialType = oEvent.getSource().getParent().getBindingContext("MaterialType").getObject().mType
        let oTemplateData = oEvent.getSource().getParent().getBindingContext("MaterialType").getObject().template
        this._GenerateExcelTemplate(oTemplateData, sMaterialType)

      },
      _GenerateExcelTemplate: async function (oData, sMaterialType) {
        const workbook = new ExcelJS.Workbook();

        for (const table of oData) {
          const worksheet = workbook.addWorksheet(table.TABNAME);

          // First row for FIELDNAME
          const fieldNameRow = table.TAB_VALUE.map(field => field.FIELDNAME);
          worksheet.addRow(fieldNameRow);

          // Second row for SCRTEXT_L
          const labelRow = table.TAB_VALUE.map(field => field.SCRTEXT_L || '');
          worksheet.addRow(labelRow);

          for (let i = 0; i < 18; i++) {
            worksheet.addRow([]);
          }

          // Style the first row (FIELDNAME)
          const header1 = worksheet.getRow(1);
          header1.height = 20;
          header1.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const field = table.TAB_VALUE[colNumber - 1];
            const isRed = field.KEYFLAG === 'X' || field.MANDATORY === 'X';
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: isRed ? '90D5FF' : 'FFFFFF' }
            };
            cell.font = {
              color: { argb: 'FF000000' },
              bold: true
            };
            cell.alignment = {
              vertical: 'middle',
              horizontal: 'center'
            };
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          });

          // Style the second row (SCRTEXT_L)
          const header2 = worksheet.getRow(2);
          header2.height = 20;
          header2.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const field = table.TAB_VALUE[colNumber - 1];
            const isRed = field.KEYFLAG === 'X' || field.MANDATORY === 'X';
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: isRed ? '90D5FF' : 'FFFFFF' }
            };
            cell.font = {
              color: { argb: 'FF000000' },
              bold: true
            };
            cell.alignment = {
              vertical: 'middle',
              horizontal: 'center'
            };
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          });

          for (let i = 3; i <= 21; i++) {
            const row = worksheet.getRow(i);
            table.TAB_VALUE.forEach((field, colIndex) => {
              const cell = row.getCell(colIndex + 1);
              cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
              };
            });
          }

          worksheet.columns.forEach(column => {
            column.width = 25;
          });

          worksheet.views = [
            {
              state: 'frozen',
              ySplit: 2
            }
          ];

          worksheet.autoFilter = {
            from: {
              row: 1,
              column: 1
            },
            to: {
              row: 2,
              column: table.TAB_VALUE.length
            }
          };
        }

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${sMaterialType}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        MessageToast.show("Excel Template Downloaded Successfully!");
      },

      onSubmitExcel: async function (oEvent) {
        var oDescriptionInput = this.byId("requestDescriptionInput");
        var oPriorityInput = this.byId("requestPriorityInput");
        var sDescription = oDescriptionInput.getValue();
        var sPriority = oPriorityInput.getValue();

        // setting into global values 
        this.reqprio = sPriority;
        this.req_desc = sDescription;

        // Reset value states to clear previous errors
        oDescriptionInput.setValueState(sap.ui.core.ValueState.None);
        oPriorityInput.setValueState(sap.ui.core.ValueState.None);

        // Validate if description and priority are not empty
        let bValid = true;
        if (!sDescription) {
          oDescriptionInput.setValueState(sap.ui.core.ValueState.Error);
          oDescriptionInput.setValueStateText("Description is required");
          bValid = false;
        }
        if (!sPriority) {
          oPriorityInput.setValueState(sap.ui.core.ValueState.Error);
          oPriorityInput.setValueStateText("Priority is required");
          bValid = false;
        }

        if (!bValid) {
          //sap.m.MessageToast.show("Description and Priority are required fields!");
          return; // Stop execution if validation fails
        }

        let bValidate = await this._ValidateExcelFiles();

        if (bValidate) {
          // Show confirmation dialog
          sap.m.MessageBox.confirm(
            "Are you sure want to submit?",
            {
              title: "Confirm Submission",
              onClose: function (oAction) {
                if (oAction === sap.m.MessageBox.Action.OK) {
                  this.oWizard.setBusy(true);
                  this._oFragment.close();
                  this.processMassUpload(this.reqid);
                  this.getView().byId("idRequest").setText(`Request Id : ${this.reqid}`);
                } else {
                  // User clicked No or Cancel - do nothing
                  sap.m.MessageToast.show("Submission cancelled");
                }
              }.bind(this)
            }
          );
        } else {
          sap.m.MessageToast.show("Invalid File Format...!!");
        }
      },
      onSubmitopenFrag: async function () {
        try {
          const bValidate = await this._ValidateExcelFiles();

          if (bValidate) {
            var oView = this.getView();

            if (!this._oFragment) {
              Fragment.load({
                id: oView.getId(),
                name: "qudgmaterialmassupload.fragments.RequestingData",
                controller: this
              }).then(function (oFragment) {
                this._oFragment = oFragment;
                oView.addDependent(oFragment);
                oFragment.open(); // open the dialog
              }.bind(this));
            } else {
              this._oFragment.open();
            }
          } else {
            // Optionally show error/toast
            MessageToast.show("Please upload the file");
          }
        } catch (error) {
          console.error("Validation or fragment open failed:", error);
        }
      },
      onCancelFrag: function () {
        this.byId("requestPriorityInput").setValue("");
        this.byId("requestDescriptionInput").setValue("");
        this._oFragment.close();
      },

      // onValueHelpRequested: function () {
      //   const oView = this.getView();
      //   const oModel = oView.getModel(); // your OData model
      //   const sEntitySetPath = "/zi_qudg_requstpriority_vh";

      //   if (!this._oF4HelpDialog) {
      //     Fragment.load({
      //       id: oView.getId(),
      //       name: "qudgmaterialmassupload.fragments.F4HelpforRequestPriority",
      //       controller: this
      //     }).then(function (oDialog) {
      //       this._oF4HelpDialog = oDialog;
      //       oView.addDependent(oDialog);
      //       oDialog.setModel(oModel);
      //       oDialog.setSupportMultiselect(false);

      //       // Load data to dynamically generate table
      //       oModel.read(sEntitySetPath, {
      //         success: function (oData) {
      //           const aResults = oData.results;

      //           if (aResults.length === 0) {
      //             MessageToast.show("No data found.");
      //             return;
      //           }

      //           // Define required fields and their headers
      //           const aFieldMappings = [
      //             { key: "domvalue_l", label: "Request Priority" },
      //             { key: "Ddtext", label: "Description" }
      //           ];

      //           // Build columns
      //           const aColumns = aFieldMappings.map(function (field) {
      //             return new sap.m.Column({
      //               header: new sap.m.Label({ text: field.label })
      //             });
      //           });

      //           // Build row template
      //           const oTemplate = new sap.m.ColumnListItem({
      //             cells: aFieldMappings.map(function (field) {
      //               return new sap.m.Text({ text: "{" + field.key + "}" });
      //             })
      //           });

      //           // Create table
      //           const oTable = new sap.m.Table({
      //             columns: aColumns,
      //             mode: "SingleSelectLeft"
      //           });

      //           // Bind data to table
      //           oTable.bindItems({
      //             path: sEntitySetPath,
      //             template: oTemplate
      //           });

      //           // Attach to ValueHelpDialog
      //           oDialog.setTable(oTable);
      //           oDialog.open();
      //         },
      //         error: function () {
      //           MessageToast.show("Failed to load value help data.");
      //         }
      //       });
      //     }.bind(this));
      //   } else {
      //     this._oF4HelpDialog.open();
      //   }
      // },

      // onValueHelpOk: function (oEvent) {
      //   const oSelectedItem = oEvent.getParameter("tokens")[0];
      //   if (oSelectedItem) {
      //     const sKey = oSelectedItem.getKey();
      //     const sText = oSelectedItem.getText();
      //     const oInput = this.byId("requestPriorityInput");
      //     if (oInput) {
      //       oInput.setValue(sText);
      //     }
      //   }

      //   this._oF4HelpDialog.close();
      // },

      // onValueHelpCancel: function () {
      //   this._oF4HelpDialog.close();
      // },

      // onValueHelpAfterClose: function () {
      //   this._oF4HelpDialog.destroy();
      //   this._oF4HelpDialog = null;
      // },
      onValueHelpRequested: function () {
        const oView = this.getView();
        const oModel = oView.getModel();                            // OData v2 model
        const sEntitySetPath = "/zi_qudg_requstpriority_vh";

        if (!this._oF4HelpDialog) {
          sap.ui.core.Fragment.load({
            id: oView.getId(),
            name: "qudgmaterialmassupload.fragments.F4HelpforRequestPriority",
            controller: this
          }).then(function (oDialog) {
            this._oF4HelpDialog = oDialog;
            oView.addDependent(oDialog);
            oDialog.setModel(oModel);
            oDialog.setSupportMultiselect(false);

            // Tell ValueHelpDialog which fields are key/description so tokens work
            if (oDialog.setKey) { oDialog.setKey("domvalue_l"); }
            if (oDialog.setDescriptionKey) { oDialog.setDescriptionKey("Ddtext"); }

            // Preload to build columns and cache the list for local validation
            oModel.read(sEntitySetPath, {
              success: function (oData) {
                const aResults = oData.results || [];

                if (!aResults.length) {
                  sap.m.MessageToast.show("No data found.");
                  return;
                }

                // Cache allowed values for fast local validation later
                oView.setModel(new sap.ui.model.json.JSONModel(aResults), "ReqPrioVH");

                // Build columns dynamically
                const aFieldMappings = [
                  { key: "domvalue_l", label: "Request Priority" },
                  { key: "Ddtext", label: "Description" }
                ];

                const aColumns = aFieldMappings.map(function (field) {
                  return new sap.m.Column({
                    header: new sap.m.Label({ text: field.label })
                  });
                });

                const oTemplate = new sap.m.ColumnListItem({
                  cells: aFieldMappings.map(function (field) {
                    return new sap.m.Text({ text: "{" + field.key + "}" });
                  })
                });

                const oTable = new sap.m.Table({
                  columns: aColumns,
                  mode: "SingleSelectLeft"
                });

                // Bind table directly to the OData set
                oTable.bindItems({
                  path: sEntitySetPath,
                  template: oTemplate
                });

                oDialog.setTable(oTable);
                oDialog.open();
              },
              error: function () {
                sap.m.MessageToast.show("Failed to load value help data.");
              }
            });
          }.bind(this));
        } else {
          this._oF4HelpDialog.open();
        }
      },

      onValueHelpOk: function (oEvent) {
        const oSelectedToken = (oEvent.getParameter("tokens") || [])[0];
        const oInput = this.byId("requestPriorityInput");
        if (oSelectedToken && oInput) {
          const sKey = oSelectedToken.getKey();  // domvalue_l
          const sText = oSelectedToken.getText(); // Ddtext

          // Show a friendly text but keep the key if you need it on submit
          oInput.setValue(sText);
          oInput.data("priorityKey", sKey);
          oInput.setValueState(sap.ui.core.ValueState.None);
        }
        this._oF4HelpDialog.close();
      },

      onValueHelpCancel: function () {
        this._oF4HelpDialog.close();
      },

      /**
       * Strict validator: if user typed something that is NOT in the VH list,
       * clear the field and show an error/toast.
       */
      onPriorityChange: function (oEvent) {
        const oInput = oEvent.getSource();
        const sVal = (oInput.getValue() || "").trim();
        const oView = this.getView();

        if (!sVal) {
          oInput.setValueState(sap.ui.core.ValueState.None);
          oInput.data("priorityKey", null);
          return;
        }

        // 1) Try local validation from the cached VH list
        const oVHModel = oView.getModel("ReqPrioVH");
        if (oVHModel) {
          const aList = oVHModel.getData() || [];
          const oHit = aList.find(function (r) {
            return r.domvalue_l === sVal || r.Ddtext === sVal;
          });

          if (oHit) {
            // Normalize: set display text and remember key
            oInput.setValue(oHit.Ddtext || oHit.domvalue_l);
            oInput.data("priorityKey", oHit.domvalue_l);
            oInput.setValueState(sap.ui.core.ValueState.None);
            return;
          }

          // No local hit → mark invalid
          markInvalid();
          return;
        }

        // 2) If no cache yet, validate against backend with an OR filter
        const oModel = oView.getModel();
        const sEntitySetPath = "/zi_qudg_requstpriority_vh";
        const Filter = sap.ui.model.Filter;
        const FO = sap.ui.model.FilterOperator;

        const oOrFilter = new Filter({
          filters: [
            new Filter("domvalue_l", FO.EQ, sVal),
            new Filter("Ddtext", FO.EQ, sVal)
          ],
          and: false
        });

        oModel.read(sEntitySetPath, {
          filters: [oOrFilter],
          success: function (oData) {
            const aRes = oData.results || [];
            if (aRes.length) {
              // Optionally cache the whole list later; for now accept first hit
              const r = aRes[0];
              oInput.setValue(r.Ddtext || r.domvalue_l);
              oInput.data("priorityKey", r.domvalue_l);
              oInput.setValueState(sap.ui.core.ValueState.None);
            } else {
              markInvalid();
            }
          }.bind(this),
          error: markInvalid
        });

        function markInvalid() {
          oInput.setValue("");
          oInput.data("priorityKey", null);
          oInput.setValueState(sap.ui.core.ValueState.Error);
          oInput.setValueStateText("Please choose a value using F4.");
          sap.m.MessageToast.show("Please choose a value from the list (F4).");
        }
      },
      _ValidateExcelFiles: async function () {
        let that = this;
        let oTable = this.getView().byId('idMtype_table');
        let aItems = oTable.getItems();

        let validationPromises = [];

        aItems.forEach(function (oItem) {
          let aCells = oItem.getCells();
          aCells.forEach(function (oCell) {
            if (oCell instanceof sap.ui.unified.FileUploader) {
              let sValue = oCell.getValue();
              if (sValue) {
                let sFileType = sValue.split('.').pop().toLowerCase();
                if (sFileType === 'xlsx') {
                  let oFile = oCell.oFileUpload.files[0];
                  if (oFile) {
                    validationPromises.push(that._readAndValidateExcel(oFile, oCell, that));
                  } else {
                    oCell.setValueState('Error');
                    oCell.setValueStateText('File upload failed');
                    validationPromises.push(Promise.resolve(false));
                  }
                } else {
                  oCell.setValueState('Error');
                  oCell.setValueStateText('Invalid File Type');
                  validationPromises.push(Promise.resolve(false));
                }
              } else {
                oCell.setValueState('Error');
                oCell.setValueStateText("No file uploaded");
                validationPromises.push(Promise.resolve(false));
              }
            }
          });
        });

        let results = await Promise.all(validationPromises);

        return results.every(isValid => isValid);
      },
      _readAndValidateExcel: function (oFile, oCell, that) {
        return new Promise((resolve, reject) => {
          var reader = new FileReader();
          reader.onload = function (e) {
            var data = new Uint8Array(e.target.result);
            var workbook = XLSX.read(data, { type: "array" });

            let isBlankSheet = true;
            var uploadedData = [];

            workbook.SheetNames.forEach(sheetName => {
              var sheet = workbook.Sheets[sheetName];
              var sheetJson = XLSX.utils.sheet_to_json(sheet, { header: 1 });

              // Blank content check: at least one non-empty cell from row index 2 (row 3 in Excel)
              if (sheetJson.length > 2) {
                for (let i = 2; i < sheetJson.length; i++) {
                  let row = sheetJson[i];
                  if (row && row.some(cell => cell !== null && cell !== undefined && cell !== "")) {
                    isBlankSheet = false;
                    break;
                  }
                }
              }

              uploadedData.push({
                TABNAME: sheetName,
                TAB_VALUE: sheetJson[0] // Store the first row for structure validation
              });
            });

            if (isBlankSheet) {
              oCell.setValueState('Error');
              oCell.setValueStateText("Excel sheet is blank. Please enter at least one value.");
              return resolve(false);
            }

            // Validate structure against expected template
            let expectedData = oCell.getParent().getBindingContext("MaterialType").getObject().template;
            let isValidExcel = that._validateUploadedExcel(uploadedData, expectedData);

            if (!isValidExcel) {
              oCell.setValueState('Error');
              oCell.setValueStateText("File Mismatch...!!");
              return resolve(false);
            }

            oCell.setValueState('None');
            resolve(true);
          };

          reader.onerror = function (error) {
            oCell.setValueState('Error');
            oCell.setValueStateText("File Read Error");
            resolve(false);
          };

          reader.readAsArrayBuffer(oFile);
        });
      },

      _validateUploadedExcel: function (uploadedData, expectedData) {
        // Extract sheet names from both uploaded and expected data
        let uploadedSheetNames = uploadedData.map(sheet => sheet.TABNAME);
        let expectedSheetNames = expectedData.map(sheet => sheet.TABNAME);

        // ✅ Ensure the number of sheets match
        if (uploadedSheetNames.length !== expectedSheetNames.length) {
          return false;
        }

        // ✅ Ensure all expected sheets exist and no extra sheets are present
        let hasSameSheets = uploadedSheetNames.every(sheet => expectedSheetNames.includes(sheet)) &&
          expectedSheetNames.every(sheet => uploadedSheetNames.includes(sheet));
        if (!hasSameSheets) {
          return false;
        }

        // ✅ Validate field names for each matching sheet
        let isValidFields = expectedData.every(expectedSheet => {
          let uploadedSheet = uploadedData.find(sheet => sheet.TABNAME === expectedSheet.TABNAME);
          if (!uploadedSheet) return false; // Sheet not found (extra safety check)

          return JSON.stringify(uploadedSheet.FIELDNAMES) === JSON.stringify(expectedSheet.FIELDNAMES);
        });

        return isValidFields;
      },
      // to check workitem id 
      checkWorkItemRequests: function () {
        debugger;
        let that = this;
        var oModel = this.getOwnerComponent().getModel("ZP_QU_DG_WORKITM_RQSTS_SRV");
        oModel.read("/ZP_QU_DG_WORKITEMWITHREQUESTS", {
          urlParameters: {
            "sap-client": "200",
            "$skip": "0",
            "$top": "1"
          },
          filters: [new sap.ui.model.Filter("Technical_WorkFlow_Object", sap.ui.model.FilterOperator.EQ, this.reqid)],
          success: function (oData) {
            debugger;
            if (oData.results.length === 0) {
              // handle empty array case
            } else {
              that.WorkItem_ID = oData.results[0].WorkItem_ID;
              that._ProcessId = oData.results[0].process_id;
            }
            if (oData.results && oData.results.length > 0 && oData.results[0].WorkItem_ID) {
              that.getView().byId("onEdit").setProperty("visible", false);
              that.getView().getModel("graphStatsModel").setData({
                proceed: false,
                proceedWithoutError: false,
                totalCount: that.totalcountError,
                errorCount: that.totalerrorCount,
                noErrorCount: that.totalnoErrorCount
              });
            }

          },
          error: function (oError) {
            console.error("Error checking work item requests:", oError);
          }
        });
      },


      processMassUpload: function (reqid) {
        debugger;
        let oTable = this.getView().byId("idMtype_table").getItems();
        let aFileUploader = [];
        let that = this;

        oTable.forEach((item) => {
          aFileUploader.push({
            fileUploader: item.getAggregation("cells")[2],
            materialType: item.getBindingContext("MaterialType").getObject().mType
          });
        });

        this.count = 0;
        aFileUploader.forEach((data) => {
          var oDataModel = that.getView().getModel("ZQU_DG_MAT_MASS_UPLOAD_SRV");
          var sTokenForUpload = oDataModel.getSecurityToken();
          var oHeaderParameter = new sap.ui.unified.FileUploaderParameter({
            name: "X-CSRF-Token",
            value: sTokenForUpload,
          });

          // Use material type instead of file name
          var sMaterialType = data.materialType;
          var oHeaderSlug = new sap.ui.unified.FileUploaderParameter({
            name: "SLUG",
            value: `${sMaterialType}|${reqid}|${that.reqprio}|${that.req_desc}|ReUpload`,
          });

          // Header parameters need to be removed then added
          data.fileUploader.removeAllHeaderParameters();
          data.fileUploader.addHeaderParameter(oHeaderParameter);
          data.fileUploader.addHeaderParameter(oHeaderSlug);
          var sUrl = oDataModel.sServiceUrl + "/MassUploadSet";
          data.fileUploader.setUploadUrl(sUrl);
          data.fileUploader.upload();
          this.count++;
        });
      },

      handleUploadComplete: function (oEvent) {
        var sResponse = oEvent.getParameter("status");
        let error = oEvent.getParameters("response").response;
        if (sResponse === 201 || sResponse === 202 || sResponse === 204) {
          MessageToast.show(`Files (${this.count}) uploaded Successfully`);
          // Call service for Errors

          const oWizard = this.oWizard;
          const oCurrentStep = this.getView().byId("idOverview");



          this._ReadErrorData()


          this.oWizard.setBusy(false);
          oCurrentStep.setValidated(true);
          oWizard.nextStep();

        } else {
          MessageToast.show("Upload Failed" + error);
          this.oWizard.setBusy(false);
        }
      },

      onBeforeRebindChart: function (oEvent) {
        oEvent.getParameter("bindingParams").filters.push(new sap.ui.model.Filter("Reqid", "EQ", this.reqid));
        debugger;
        const oSmartChart = this.byId("smartErrorChart");
        oSmartChart.getChartAsync().then((chart) => {
          const oVizProperties = {
            plotArea: {
              dataLabel: {
                visible: true,
              },
              colorPalette: ["#f53131", "#30914c"],
            },
          };
          chart.setVizProperties(oVizProperties);
          chart.attachSelectData(this.onSelectChart, this);
          chart.attachDeselectData(this.onDeselectChart, this);
        });
      },


      onBeforeRebindTable: function (oEvent) {

        let that = this;
        let oBindingParams = oEvent.getParameter("bindingParams");

        // setting the wizard into the third step
        var oOverviewStep = this.byId("idOverview");
        that.oWizard.setCurrentStep(oOverviewStep);
        that.oWizard.goToStep(oOverviewStep);

        // Add your existing Reqid filter
        if (this.reqid) {
          oBindingParams.filters.push(
            new sap.ui.model.Filter("Reqid", "EQ", this.reqid)
          );
        }

        // Add filter for active entities
        oBindingParams.filters.push(new sap.ui.model.Filter("IsActiveEntity", "EQ", true));


        // Add error filter if it exists
        if (this.oErrorFilter) {
          oBindingParams.filters.push(this.oErrorFilter);
        }

        // search
        if (this.sSearchTerm) {
          const aSearchableFields = [
            "Matnr", // Material Number
            "maktx", // Material Description
            "Mtart", // Material Type
            "Mbrsh",  // Industry Sector
            "Meins"  // Basic Unit of Measure
          ];

          const aFilters = aSearchableFields.map(sField => {
            return new Filter({
              path: sField,
              operator: FilterOperator.Contains,
              value1: this.sSearchTerm
            });
          });

          const oCombinedSearchFilter = new Filter({
            filters: aFilters,
            and: false
          });

          oBindingParams.filters.push(oCombinedSearchFilter);
        }

        oBindingParams.events = {
          dataReceived: function (oDataReceivedEvent) {
            that._UploadedData = oDataReceivedEvent.getParameter("data").results;
          }
        };
        this.checkWorkItemRequests();
      },

      formatRowHighlight: function (oValue) {
        if (oValue) {
          return "Error";
        } else {
          return "Success";
        }
      },
      Formatdraft: function (oValue) {
        if (this.Daftdata && this.Daftdata.includes(oValue)) {
          return oValue + "\n Draft";
        } else {
          return oValue;
        }
      },

      onActionButtonPress: function (oEvent) {
        // debugger
        var oButton = oEvent.getSource();
        let selectedTableData = oEvent
          .getSource()
          .getBindingContext()
          .getObject();
        const selData = new JSONModel(selectedTableData);
        this.byId("actionSheet").openBy(oButton);
        this.byId("actionSheet").setModel(selData, "selData");
      },

      onSelectChart: function (oEvent) {
        debugger;
        const type = oEvent.getParameters().data[0].data.measureNames;
        const oTable = this.getView().byId("smartErrorTable");

        if (type === "Errors") {
          this.oErrorFilter = new sap.ui.model.Filter({
            path: "IsError",
            operator: sap.ui.model.FilterOperator.EQ,
            value1: true,
          });
        } else if (type === "Without_Errors") {
          this.oErrorFilter = new sap.ui.model.Filter({
            path: "IsError",
            operator: sap.ui.model.FilterOperator.EQ,
            value1: false,
          });
        }
        oTable.rebindTable();
      },
      onDeselectChart: function (oEvent) {
        // Clear the error filter to show all data
        this.oErrorFilter = null;
        const oTable = this.getView().byId("smartErrorTable");
        oTable.rebindTable();
      },
      _debounceRebindTable: function (oTable) {
        if (this._rebindDebounceTimer) {
          clearTimeout(this._rebindDebounceTimer);
        }
        this._rebindDebounceTimer = setTimeout(function () {
          oTable.rebindTable();
          this._rebindDebounceTimer = null;
        }.bind(this), this.REBIND_DEBOUNCE_TIME);
      },
      wizardCompletedHandler: function () {
        var oWizard = this.oWizard;
        var oLastStep = this.getView().byId("idOverview");

        // Optionally hide or reset steps as necessary
        oLastStep.setValidated(false); // Ensure it's validated
        oWizard.goToStep(oLastStep);

      },

      onCheckDuplicate: function (oEvent) {
        this.oTable = this.getView().byId("smartErrorTable");
        this.oTable.setBusy(true);
        var rowData = oEvent.getSource().getModel("selData").getData();
        const currentRecord = new JSONModel([rowData]);
        this.getView().setModel(currentRecord, "currentRecord");

        const oModel = this.getOwnerComponent().getModel(

        );

        var mParameters = {
          SNo: rowData.SNo,
          Reqid: this.reqid,
          Matnr: rowData.Matnr,
          IsActiveEntity: true,
        };

        oModel.callFunction("/CheckDuplicate", {
          method: "POST",
          urlParameters: mParameters,
          success: function (oData, response) {
            if (oData.results.length === 0) {
              MessageToast.show("No Duplicates Available");
              this.oTable.setBusy(false);
              return;
            }
            const duplicateModel = new JSONModel(oData.results);
            this.getView().setModel(duplicateModel, "duplicateModel");

            if (!this.duplicateFragment) {
              this.duplicateFragment = sap.ui.xmlfragment(
                "qudgmaterialmassupload.fragments.DuplicateCheck",
                this
              );
              this.getView().addDependent(this.duplicateFragment);
            }

            this.duplicateFragment.open();
            this.oTable.setBusy(false);
          }.bind(this),
          error: function (oError) {
            MessageToast.show("Error calling function import", oError);
            this.oTable.setBusy(false);
          }.bind(this),
        });
      },

      onCloseDuplicateCheck: function () {
        this.duplicateFragment.close();
      },
      onIgnoreDuplicates: function () {
        let sPath = this.getView().getBindingContext();
        let oModelData = this.getView().getModel();
        if (oModelData.getProperty(sPath + "/dupindicator") === false) {
          oModelData.setProperty(sPath + "/dupindicator", true);
          sap.m.MessageToast.show("Potential duplicates Ignored");
        }
        else {
          oModelData.setProperty(sPath + "/dupindicator", false);
          sap.m.MessageToast.show("Potential duplicates will be checked");
        }
        this.duplicateFragment.close();
      },

      handleWizardCancel: function () { },

      onEditRecord: function (oEvent) {
        debugger;
        var rowData = oEvent.getSource().getModel("selData").getData();
        var sComponent = "zmaterialcreate.materialcreate"; // to navite the material create page navigation
        let oParams = {
          SNO: rowData.SNo,
          REQID: this.reqid,
          MATNR: rowData.Matnr,
          ISACTIVEENTITY: true
        }
        let oParamsDraft = {
          SNO: rowData.SNo,
          REQID: this.reqid,
          MATNR: rowData.Matnr,
          ISACTIVEENTITY: false
        }

        let oPayload = {
          SNo: rowData.SNo,
          Reqid: this.reqid,
          Matnr: rowData.Matnr,
          IsActiveEntity: true,
          PreserveChanges: true
        };

        if (this.Daftdata && this.Daftdata.includes(rowData.Matnr)) {
          sap.ui.getCore().navigateExternal(sComponent, '', { params: oParamsDraft });
        } else {
          // for active requests
          let oModel = this.getOwnerComponent().getModel()
          oModel.callFunction('/ZP_QU_DG_MARA_MASSREQEdit', {
            method: 'POST',
            urlParameters: oPayload,
            success: function (oData, oRes) {
              sap.ui.getCore().navigateExternal(sComponent, '', { params: oParams });
            }.bind(this),
            error: function (oErr) {
              try {
                const errorData = JSON.parse(oErr.responseText);
                const errorMessage = errorData.error?.message?.value || "An unknown error occurred.";
                sap.m.MessageBox.error(errorMessage, { title: "Error" });
              } catch {
                sap.m.MessageBox.error("Failed to process the error. Please try again.", { title: "Error" });
              }
            }
          })
        }
      },

      onPressErrors: function (oEvent) {
        debugger;
        const oModel = this.getOwnerComponent().getModel();
        var rowData = oEvent.getSource().getModel("selData").getData();
        this.oWizard.setBusy(true);

        //debugger;
        oModel.callFunction("/displayallerrors", {
          method: "POST",
          urlParameters: {
            SNo: rowData.SNo,
            Reqid: this.reqid,
            Matnr: rowData.Matnr,
            IsActiveEntity: rowData.IsActiveEntity,
          },
          success: function (oData, oRes) {
            this.oWizard.setBusy(false);
            // Parse the SAP message header
            const sapMessage = JSON.parse(oRes.headers["sap-message"]);

            let sMsg = sapMessage.message;
            if (sapMessage.details && sapMessage.details.length > 0) {
              // sMsg += "\n\nAdditional Errors:";
              sapMessage.details.forEach((detail) => {
                sMsg += `\n ${detail.message}`;
              });
            }
            MessageBox.error(sMsg, {
              title: "Error"
            });
            console.error("Full Error Message:", sMsg);

          }.bind(this),
          error: function (oError) {
            this.oWizard.setBusy(false);
            MessageToast.show("Something went wrong...!!!", oError);
          }.bind(this),
        });
      },
      onPressProceedWihoutError: async function (oEvent) {
        // let oTable = this.SmartErrorTable;
        //let oSmartChart = this.SmartErrorChart;
        try {
          let that = this;
          debugger;
          // console.log("clicked");
          const oModel = this.getOwnerComponent().getModel();
          const firstValidRecord = this._UploadedData.find(item => item.IsError === false);
          if (!firstValidRecord) {
            MessageToast.show("No Valid Records found to proceed..!!!");
            return;
          }
          this.getView().setBusy(true);

          // First call - ignore_error
          await new Promise((resolve, reject) => {
            oModel.callFunction("/ignore_error", {
              method: "POST",
              urlParameters: {
                Reqid: this.reqid,
              },
              success: function (oData, response) {
                MessageToast.show("Errors disregarded successfully..!!");
                //this.byId("smartErrorTable").rebindTable();
                //this.byId("smartErrorChart").rebindChart();
                resolve();
              },
              error: function (oError) {
                reject(oError);
              }
            });
          });

          // Second call - initiate_workflow (only after first call succeeds)
          await new Promise((resolve, reject) => {
            oModel.callFunction("/initiate_workflow", {
              method: "POST",
              urlParameters: {
                SNo: firstValidRecord.SNo,
                Reqid: this.reqid,
                Matnr: "",
                IsActiveEntity: true,
              },
              success: function (oData, response) {
                MessageBox.success(`Workflow initiated successfully...!!!`, {
                  onClose: () => {
                    that.getOwnerComponent().getRouter().navTo("MainPage");
                    resolve();
                  }
                });
              },
              error: function (oError) {
                reject(oError);
              }
            });
          });

          // After both calls complete successfully
          this._ReadErrorData();

        } catch (oError) {
          MessageToast.show("Something went wrong...!!!", oError);
        } finally {
          this.getView().setBusy(false);
        }
      },

      onPressCancel: function () {
        var oOverviewStep = this.byId("idOverview");
        this.oWizard.setCurrentStep(oOverviewStep);
        this.oWizard.goToStep(oOverviewStep);
        debugger;
        var oMultiComboBox = this.byId("idMultiCombo");
        // clear selected keys
        oMultiComboBox.setSelectedKeys([]);
        if (!this.oMultiComboBox?.getEditable()) {
          this.oMultiComboBox?.setEditable(true);
        }
        this.getOwnerComponent().getModel("MaterialType").setData([]);


        // Navigate to the main page
        const oRouter = this.getOwnerComponent().getRouter();
        oRouter.navTo("MainPage");
      },

      OnPressErrorExcel: function () {
        var that = this;
        this.getView().setBusy(true);

        var oPayload = {
          REQID: this.reqid
        };

        let oModel = this.getOwnerComponent().getModel("ZQU_DG_MAT_MASS_UPLOAD_SRV");

        oModel.callFunction("/Export_all_errors", {
          method: "POST",
          urlParameters: oPayload,
          success: function (oResponse) {
            that.getView().setBusy(false);

            try {
              var responseData = oResponse;

              if (!responseData) {
                throw new Error("Empty response from server");
              }

              var finalDataString = responseData.d?.final_data ||
                responseData.final_data ||
                responseData.d?.results?.final_data;

              if (!finalDataString) {
                throw new Error("Could not find error data in response");
              }

              var errorData = JSON.parse(finalDataString);
              if (!Array.isArray(errorData)) {
                errorData = errorData && typeof errorData === 'object' ? [errorData] : [];
              }

              if (errorData.length === 0) {
                sap.m.MessageToast.show("No error data available to export");
                return;
              }

              // Create HTML table with proper formatting
              var html = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" 
                      xmlns:x="urn:schemas-microsoft-com:office:excel"
                      xmlns="http://www.w3.org/TR/REC-html40">
                <head>
                    <!--[if gte mso 9]>
                    <xml>
                        <x:ExcelWorkbook>
                            <x:ExcelWorksheets>
                                <x:ExcelWorksheet>
                                    <x:Name>Material Errors</x:Name>
                                    <x:WorksheetOptions>
                                        <x:DisplayGridlines/>
                                    </x:WorksheetOptions>
                                </x:ExcelWorksheet>
                            </x:ExcelWorksheets>
                        </x:ExcelWorkbook>
                    </xml>
                    <![endif]-->
                    <style>
                        td {
                            vertical-align: top;
                            mso-style-parent: "";
                        }
                        .errors {
                            white-space: pre-wrap; /* Keeps line breaks in cell */
                            word-wrap: break-word;
                            width: 500px; /* Column width in px */
                        }
                    </style>
                </head>
                <body>
                    <table border="1">
                        <tr>
                            <th>Material ID</th>
                            <th>Error Messages</th>
                        </tr>`;

              // Populate rows
              errorData.forEach(function (material) {
                if (!material) return;

                var materialId = material.MATNR || "N/A";
                var errors = material.ERRORS || [];

                // Add serial number in bold
                var errorText = errors.length > 0
                  ? errors.map((e, i) => `<b>${i + 1}.</b> ${e.ERROR_DATA || "No error message"}`).join('\r\n')
                  : 'No errors found';

                html += `<tr>
                                <td>${materialId}</td>
                                <td class="errors">${errorText}</td>
                             </tr>`;
              });

              html += `</table></body></html>`;

              // Create Blob and download
              var blob = new Blob([html], {
                type: 'application/vnd.ms-excel'
              });
              var link = document.createElement("a");
              link.href = URL.createObjectURL(blob);
              link.download = `Material_Errors_${new Date().toISOString().slice(0, 10)}.xls`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);

            } catch (e) {
              console.error("Export processing error:", e);
              sap.m.MessageToast.show(`Export failed: ${e.message}`);
            }
          },
          error: function (oError) {
            that.getView().setBusy(false);
            console.error("API Error:", oError);
            var errorMsg = oError.responseText ?
              JSON.parse(oError.responseText).error.message.value :
              oError.message || "Unknown error";
            sap.m.MessageToast.show(`Export failed: ${errorMsg}`);
          }
        });
      },

      onNavigateToAnotherApp: function () {
        var oCrossAppNavigator = sap.ushell.Container.getService(
          "CrossApplicationNavigation"
        ); // get a handle on the global XAppNav service
        var hash =
          (oCrossAppNavigator &&
            oCrossAppNavigator.hrefForExternal({
              target: {
                semanticObject: "ZMASSMATTMPLT",
                action: "manage",
              },
            })) ||
          ""; // generate the Hash to display a Supplier
        oCrossAppNavigator.toExternal({
          target: {
            shellHash: hash,
          },
        });
      },

      onShowLog: function (oEvent) {
        this.getView().setBusy(true);
        this._PrepareLog(oEvent)
      },

      onCloseLog: function () {
        let _oDialogLog = this.getView().byId("idLogs");
        _oDialogLog.close();
        _oDialogLog.destroy();
        _oDialogLog === null;
      },

      _PrepareLog: function (oEvent) {
        let oWorkflowModel = this.getOwnerComponent().getModel("WorkFlowModel");
        debugger;
        let _oDialogLog = this.getView().byId("idLogs");
        if (!_oDialogLog) {
          _oDialogLog = new sap.ui.xmlfragment(this.getView().getId(), "qudgmaterialmassupload.fragments.Logs", this);
          this.getView().addDependent(_oDialogLog);
        }
        let sWorkItemId = this.WorkItem_ID
        if (!sWorkItemId || sWorkItemId === undefined) {
          sap.m.MessageBox.show("WorkItem ID is not present")
          return
        }
        oWorkflowModel.read('/WorkflowLogSet', {
          filters: [new sap.ui.model.Filter('WfId', "EQ", sWorkItemId)],
          success: function (oData, oRes) {
            let aFilteredData = oData.results.filter((item) => {
              return item.WiStat !== "PENDING"
            })
            this._LogForTimeline(aFilteredData)
            this.getView().setBusy(false)
            _oDialogLog.open()
          }.bind(this),
          error: function (oErr) {
            this.getView().setBusy(false)
          }.bind(this),
        })

      },
      _LogForTimeline: function (aData) {
        var logModel = new sap.ui.model.json.JSONModel();
        logModel.setData({ "LogCollection": aData });
        this.getView().byId("logList").setModel(logModel, "logModel");
      },
      onShowStatus: function (oEvent) {
        debugger;
        this.getView().setBusy(true);
        this._PrepareStatusLog(oEvent)
      },
      onCloseStatusLog: function () {
        let _oDialogStatusLog = this.getView().byId("idStatusLogs")
        _oDialogStatusLog.close();
        _oDialogStatusLog.destroy();
        _oDialogStatusLog === null;
      },

      _PrepareStatusLog: function (oEvent) {
        let oWorkflowModel = this.getOwnerComponent().getModel("WorkFlowModel");

        let sWorkItemId = this.WorkItem_ID;

        //LOG FOR STATUS --- NETWORK GRAPH
        let _oDialogStatusLog = this.getView().byId("idStatusLogs");
        if (!_oDialogStatusLog) {
          _oDialogStatusLog = new sap.ui.xmlfragment(this.getView().getId(), "qudgmaterialmassupload.fragments.StatusLog", this);
          this.getView().addDependent(_oDialogStatusLog);
        }
        debugger

        oWorkflowModel.read('/WorkflowLogSet', {
          filters: [new sap.ui.model.Filter('WfId', "EQ", sWorkItemId)],
          success: function (oData, oRes) {
            this._LogForGraph(oData.results)
            this.getView().setBusy(false)
            _oDialogStatusLog.open()
          }.bind(this),
          error: function (oErr) {
            this.getView().setBusy(false)
          }.bind(this),
        })
      },
      _LogForGraph: function (aData) {
        let aLogData = aData;
        const seenSequences = new Set();
        const aFilteredData = [];

        // Filter duplicate sequences
        for (let i = aLogData.length - 1; i >= 0; i--) {
          if (!seenSequences.has(aLogData[i].Sequence)) {
            seenSequences.add(aLogData[i].Sequence);
            aFilteredData.push(aLogData[i]);
          }
        }

        let aNodes = aFilteredData;
        let aLines = [];

        // Create lines, ensuring valid from/to references
        aFilteredData.forEach(item => {
          const { Sequence, Preceeding_seq } = item;
          if (Sequence === 'START') {
            aLines.push({ from: 'START', to: '1-1', lineType: 'Dotted' });
          }
          const predecessors = Preceeding_seq.split('&');
          predecessors.forEach(predecessor => {
            if (predecessor !== "0-0" && predecessor !== "" && aFilteredData.some(node => node.Sequence === predecessor)) {
              aLines.push({ from: predecessor, to: Sequence, lineType: "Solid" });
            }
          });
        });

        // Update WiStat for nodes after "1-1" if READY
        aNodes.forEach(item => {
          if (aNodes.some(obj => obj.Sequence === "1-1" && obj.WiStat === "READY")) {
            if (item.Sequence !== "1-1" && item.Sequence !== "START") {
              item.WiStat = "PENDING";
            }
          }
        });

        // Set default values for empty fields and nullify dates for READY
        aNodes.forEach(item => {
          item.WiText = item.WiText || "No Description";
          item.Step_name = item.Step_name || "Unknown Step";
          item.WiAagent = item.WiAagent || "Unknown";
          if (item.WiStat === 'READY') {
            item.WiAed = null;
            item.WiCt = null;
          }
        });

        const oGraphData = {
          nodes: aNodes,
          lines: aLines
        };

        console.log("Graph Data:", JSON.stringify(oGraphData, null, 2)); // Debug output

        var oNetworkModel = new sap.ui.model.json.JSONModel(oGraphData);
        const oGraph = this.byId('networkGraph');
        oGraph.setModel(oNetworkModel, 'StatusLogModel');
        oGraph.invalidate(); // Force re-render
      },
      onManageRoles: function (oEvent) {
        let oSelectedNodeContext = oEvent.getSource().getBindingContext("StatusLogModel")
        let oSelectedNode = oSelectedNodeContext.getObject()
        let aFilters = [
          new sap.ui.model.Filter("ProcessId", "EQ", this._ProcessId),
          new sap.ui.model.Filter("StepId", "EQ", oSelectedNode.Step_Id),
          new sap.ui.model.Filter("AssignedRole", "NE", ''),
        ]
        this.loadFragment({
          name: "qudgmaterialmassupload.fragments.ManageRolesUsers"
        }).then((oDialog) => {
          this._oPopOverManageRoles = oDialog;
          this._oPopOverManageRoles.setModel(this.getOwnerComponent().getModel('ZP_QU_DG_PRO_STEP_ROLE_CDS'))
          let oList = this.getView().byId("idSmartListRoles")
          let oCustomData = new sap.ui.core.CustomData({
            key: "filterObject",
            value: aFilters
          });
          oList.addCustomData(oCustomData);
          oList.rebindList()
          this._oPopOverManageRoles.openBy(oEvent.getSource());
          //initilise the users page
          this.getView().byId("idUsersPage").addEventDelegate({
            onBeforeShow: function (oEvent) {
              let sRole = oEvent.data.AssignedRole
              let sStepId = oEvent.data.StepId
              let oSmartList = this.getView().byId('idSmartListUsers')
              oSmartList.addCustomData(
                new sap.ui.core.CustomData({
                  key: "role",
                  value: sRole,
                })
              );
              oSmartList.addCustomData(
                new sap.ui.core.CustomData({
                  key: "stepId",
                  value: sStepId,
                })
              );
              oSmartList.rebindList()
            }.bind(this),

          });
        });
      },
      onBeforeRebindList: function (oEvent) {
        if (oEvent.getSource().getId() === this.getView().getId() + '--idSmartListRoles') {
          let aFilter = oEvent.getSource().getCustomData()[0].getValue()
          oEvent.getParameter("bindingParams").filters = aFilter
        } else if (oEvent.getSource().getId() === this.getView().getId() + '--idSmartListUsers') {
          let oCustomRoleData = oEvent.getSource().getCustomData().find((data) => data.getKey() === "role")
          let oCustomStepData = oEvent.getSource().getCustomData().find((data) => data.getKey() === "stepId")
          if (oCustomRoleData && oCustomStepData) {
            let sRole = oCustomRoleData.getValue()
            let sStepId = oCustomStepData.getValue()
            oEvent.getParameter("bindingParams").filters = [new sap.ui.model.Filter("RoleName", "EQ", sRole), new sap.ui.model.Filter("StepId", "EQ", sStepId)]
          }
        }

      },

      handleClosePopOver: function (oEvent) {
        if (this._oPopOverManageRoles) {
          this._oPopOverManageRoles.close()
        }
      },
      handleOnAfterPopOverClose: function (oEvent) {
        if (this._oPopOverManageRoles) {
          this._oPopOverManageRoles.destroy()
          this._oPopOverManageRoles = null
        }
      },
      handleNavigation: function (oEvent) {
        let oBindingContext = oEvent.getSource().getBindingContext()
        let navCon = this.getView().byId("navCon");
        if (oBindingContext) {
          let oUserspage = this.getView().byId('idUsersPage')
          navCon.to(oUserspage, oBindingContext.getObject());
        } else {
          navCon.back();
        }
      },
      logStatusFormatter: function (text) {
        if (text === "SUBMITTED") {
          return 'Success'
        } else if (text === "STARTED") {
          return 'Information'
        } else if (text === "REJECTED") {
          return 'Error'
        } else if (text === "APPROVED") {
          return 'Success'
        } else if (text === 'READY') {
          return "None"
        } else if (text === 'PENDING') {
          return "Standard"
        }

      },

      dateTimeFormat: function (oDate, oTime) {
        debugger;
        if (oDate && oTime) {
          let sDate = oDate.toDateString()
          let time = oTime.ms
          let newDateTime = new Date(sDate)
          return newDateTime.setMilliseconds(time)
        }

      },
      logStatusClassFormatter: function (text) {
        debugger;
        if (text === 'PENDING') {
          return 'myDisabledNode'
        }
      },
      exit: function () {
        this.getView().destroy();
      },


    });
  }
);